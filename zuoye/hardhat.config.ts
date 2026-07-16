import hardhatToolboxMochaEthersPlugin from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { configVariable, defineConfig } from "hardhat/config";

import dotenv from "dotenv"; // 1. 引入 dotenv
dotenv.config(); 
export default defineConfig({
  plugins: [hardhatToolboxMochaEthersPlugin],
  
  solidity: {
    profiles: {
      default: {
        version: "0.8.28",
      },
      production: {
        version: "0.8.28",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
    },
  },

  networks: {
    hardhatMainnet: {
      type: "edr-simulated",
      chainType: "l1",
    },
    hardhatOp: {
      type: "edr-simulated",
      chainType: "op",
    },
    sepolia: {
      type: "http",
      chainType: "l1",
      url: configVariable("SEPOLIA_RPC_URL"),
      accounts: [configVariable("SEPOLIA_PRIVATE_KEY")],
      // 💡 优化项：增加超时时间，防止 Sepolia 网络拥堵导致部署中断
      timeout: 120000, // 120秒超时
    },
  },

  // 💡 新增项：配置 Etherscan，用于部署后一键验证合约源码
 etherscan: {
    apiKey: {
      sepolia: configVariable("ETHERSCAN_API_KEY"),
    },
  },
});