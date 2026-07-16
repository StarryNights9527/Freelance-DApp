// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./interfaces/IFreelanceTypes.sol";
import "./FreelanceAccess.sol";
//实现任务的创建、提交、验收与取消等核心业务逻辑
contract FreelanceCore is IFreelanceTypes, FreelanceAccess {
   
    // 任务计数器
    uint256 private _taskIdCounter;

    // 存储所有任务：ID -> Task
    mapping(uint256 => Task) public tasks;

    // --- 核心事件 ---
    event TaskCreated(uint256 indexed taskId, address indexed creator, uint256 reward, string title);
    event WorkSubmitted(uint256 indexed taskId, address indexed freelancer, string workLink);
    event WorkApproved(uint256 indexed taskId, address indexed freelancer, uint256 reward);
    event TaskCancelled(uint256 indexed taskId, address indexed creator);

function createTask(string memory _title,uint256 _duration) external payable returns (uint256){
    require(msg.value > 0, "Reward must be greater than zero");
   require(_duration > 0, "Duration must be greater than zero");
    _taskIdCounter++;
    uint256 newTaskId = _taskIdCounter;
    tasks[newTaskId] = Task({
        id: newTaskId,
        creator: msg.sender,
        freelancer: address(0),
        reward: msg.value,
        title: _title,
        workLink: "",
        deadline: block.timestamp + _duration,
        state: TaskState.Active
    });
    emit TaskCreated(newTaskId, msg.sender, msg.value, _title);
    return newTaskId;
}

//乙方提交作品
function submitWork(uint256 _taskId, string memory _workLink) external {
    Task storage task = tasks[_taskId];
    require(task.deadline > 0, "Task does not exist");
    require(task.state == TaskState.Active, "Task is not active");
    
    task.freelancer = msg.sender;
    task.workLink = _workLink;
    task.state = TaskState.Submitted;
    
    emit WorkSubmitted(_taskId, msg.sender, _workLink);

}

//甲方验收
function approvework(uint256 _taskId) external {
    Task storage task = tasks[_taskId];
    
    require(task.state == TaskState.Submitted, "Task is not submitted");
    require(msg.sender == task.creator, "Only creator can approve work");
    
    task.state = TaskState.Completed;
    
    (uint256 fee, uint256 netAmount) = _calculateFee(task.reward);
    
    pendingWithdrawals[task.freelancer] += netAmount;

    if (fee > 0) {
        pendingWithdrawals[owner()] += fee;
    }

    emit WorkApproved(_taskId, task.freelancer, netAmount);
    }
//甲方取消任务
function cancelTask(uint256 _taskId) external nonReentrant {
    Task storage task = tasks[_taskId];
    
    require(task.state == TaskState.Active, "Task cannot be cancelled");
    require(msg.sender == task.creator, "Only creator can cancel task");
    
    task.state = TaskState.Cancelled;
    
    // 全额退还赏金给甲方
         pendingWithdrawals[task.creator] += task.reward;
        emit TaskCancelled(_taskId, task.creator);
    }

}









