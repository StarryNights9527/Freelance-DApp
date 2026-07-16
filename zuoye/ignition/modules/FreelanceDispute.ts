// ignition/modules/FreelanceDispute.ts
import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const FreelanceDisputeModule = buildModule("FreelanceDisputeModule", (m) => {
  // 部署 FreelanceDispute 合约，构造函数参数为空数组 []
  const dispute = m.contract("FreelanceDispute", []);

  return { dispute };
});

export default FreelanceDisputeModule;