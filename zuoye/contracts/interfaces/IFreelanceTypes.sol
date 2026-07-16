// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IFreelanceTypes {
  enum TaskState {
     Active,     // 进行中：等待乙方接单
        Submitted,  // 已提交：等待甲方验收
        Completed,  // 已完成：验收通过，已结算
        Cancelled,  // 已取消：甲方主动取消
        Expired,    // 已超时：超时未提交或未验收
        Disputed    // 争议中：等待仲裁者裁决
  }
struct Task {
        uint256 id;             // 任务唯一ID
        address creator;        // 甲方地址
        address freelancer;     // 乙方地址
        uint256 reward;         // 赏金金额 (Wei)
        string title;           // 任务标题
        string workLink;        // 作品链接/IPFS哈希
        uint256 deadline;       // 截止时间戳
        TaskState state;        // 当前状态
    }

}
