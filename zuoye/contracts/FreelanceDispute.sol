// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./FreelanceCore.sol";

//处理超时退款与争议仲裁逻辑，继承自 FreelanceCore
contract FreelanceDispute is FreelanceCore {
    // --- 核心事件 ---
    event TaskRefunded(uint256 indexed taskId, address indexed creator);
    event TaskDisputed(uint256 indexed taskId, address indexed freelancer);
    event DisputeResolved(uint256 indexed taskId, bool approved);
    
//超时处理：
function refundExpiredTask(uint256 _taskId) external nonReentrant {
        Task storage task = tasks[_taskId];
        
        // 校验：状态必须是 Active 或 Submitted
        require(
            task.state == TaskState.Active || task.state == TaskState.Submitted, 
            "Invalid state for refund"
        );
        // 校验：当前时间必须超过截止时间
        require(block.timestamp > task.deadline, "Task not expired yet");

        task.state = TaskState.Expired;

        // 全额退还赏金给甲方
        pendingWithdrawals[task.creator] += task.reward;

        emit TaskRefunded(_taskId, task.creator);
    }

    //乙方发起争议
    function disputeTask(uint256 _taskId) external {
        Task storage task = tasks[_taskId];
        
        // 校验：状态必须是 Submitted
        require(task.state == TaskState.Submitted, "Can only dispute submitted tasks");
        // 校验：只有接单者（乙方）能发起争议
        require(msg.sender == task.freelancer, "Only freelancer can dispute");

        task.state = TaskState.Disputed;

        emit TaskDisputed(_taskId, task.freelancer);
    }

    //仲裁
     function resolveDispute(uint256 _taskId, bool _approve) external onlyArbiter nonReentrant {
        Task storage task = tasks[_taskId];
        
        // 校验：状态必须是 Disputed
        require(task.state == TaskState.Disputed, "Task not in dispute");

        if (_approve) {
            // 乙方胜诉：走验收打款逻辑
            task.state = TaskState.Completed;
            
            (uint256 fee, uint256 netAmount) = _calculateFee(task.reward);
            
            pendingWithdrawals[task.freelancer] += netAmount;

            if (fee > 0) {
                (bool successOwner, ) = owner().call{value: fee}("");
                require(successOwner, "Transfer to owner failed");
            }
        } else {
            // 甲方胜诉：走退款逻辑
            task.state = TaskState.Cancelled;
            
            (bool success, ) = task.creator.call{value: task.reward}("");
            require(success, "Refund failed");
        }

        emit DisputeResolved(_taskId, _approve);
    }
}
