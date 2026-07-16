// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract FreelanceAccess is Ownable, ReentrancyGuard {
   uint256 public constant PLATFORM_FEE_BPS = 500; 
    uint256 public constant BPS_DENOMINATOR = 10000;
    
    // 记录每个地址可提取的余额
mapping(address => uint256) public pendingWithdrawals;

    address public arbiter;// 指定的平台仲裁者地址
    event ArbiterChanged(address indexed oldArbiter, address indexed newArbiter);

constructor() Ownable(msg.sender) {
        // 默认将部署者设为初始仲裁者
        arbiter = msg.sender;
    }

  modifier onlyArbiter() {
        require(msg.sender == arbiter, "Only arbiter can call this function");
        _;
    }

    function setArbiter(address _newArbiter) external onlyOwner {
        require(_newArbiter != address(0), "Invalid arbiter address");
        address oldArbiter = arbiter;
        arbiter = _newArbiter;
        emit ArbiterChanged(oldArbiter, _newArbiter);
    }
 function _calculateFee(uint256 amount) internal pure returns (uint256 fee, uint256 netAmount) {
        fee = (amount * PLATFORM_FEE_BPS) / BPS_DENOMINATOR;
        netAmount = amount - fee;
    }

// 提款函数
function withdraw() external nonReentrant {
    uint256 amount = pendingWithdrawals[msg.sender];
    require(amount > 0, "No funds to withdraw");
    
    pendingWithdrawals[msg.sender] = 0; // 先清零再转账（防重入）
    (bool success, ) = msg.sender.call{value: amount}("");
    require(success, "Withdraw failed");
}

}
