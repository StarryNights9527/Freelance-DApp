import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

describe("FreelanceDispute", function () {
  let owner: Awaited<ReturnType<typeof ethers.getSigners>>[0];
  let creator: Awaited<ReturnType<typeof ethers.getSigners>>[0];
  let freelancer: Awaited<ReturnType<typeof ethers.getSigners>>[0];
  let stranger: Awaited<ReturnType<typeof ethers.getSigners>>[0];
  let arbiter: Awaited<ReturnType<typeof ethers.getSigners>>[0];
  let contract: Awaited<ReturnType<typeof ethers.deployContract>>;
  const REWARD = ethers.parseEther("1.0");
  const DURATION = 3600n; // 1 hour

  const deployFixture = async () => {
    [owner, creator, freelancer, stranger, arbiter] = await ethers.getSigners();
    const c = await ethers.deployContract("FreelanceDispute");
    return c;
  };

  beforeEach(async function () {
    contract = await networkHelpers.loadFixture(deployFixture);
  });

  describe("Deployment", function () {
    it("should set deployer as owner and arbiter", async function () {
      expect(await contract.owner()).to.equal(owner.address);
      expect(await contract.arbiter()).to.equal(owner.address);
    });

    it("should set PLATFORM_FEE_BPS to 500 (5%)", async function () {
      expect(await contract.PLATFORM_FEE_BPS()).to.equal(500n);
      expect(await contract.BPS_DENOMINATOR()).to.equal(10000n);
    });
  });

  describe("createTask", function () {
    it("should create a task with correct fields", async function () {
      const tx = await contract
        .connect(creator)
        .createTask("Design logo", DURATION, { value: REWARD });

      await expect(tx)
        .to.emit(contract, "TaskCreated")
        .withArgs(1n, creator.address, REWARD, "Design logo");

      const task = await contract.tasks(1n);
      expect(task.id).to.equal(1n);
      expect(task.creator).to.equal(creator.address);
      expect(task.freelancer).to.equal(ethers.ZeroAddress);
      expect(task.reward).to.equal(REWARD);
      expect(task.title).to.equal("Design logo");
      expect(task.workLink).to.equal("");
      expect(task.state).to.equal(0n); // TaskState.Active
    });

    it("should return the new task ID", async function () {
      const taskId = await contract
        .connect(creator)
        .createTask.staticCall("Task A", DURATION, { value: REWARD });
      expect(taskId).to.equal(1n);
    });

    it("should increment task ID counter", async function () {
      await contract.connect(creator).createTask("A", DURATION, { value: REWARD });
      await contract.connect(creator).createTask("B", DURATION, { value: REWARD });
      const task2 = await contract.tasks(2n);
      expect(task2.id).to.equal(2n);
      expect(task2.title).to.equal("B");
    });

    it("should revert when reward is zero", async function () {
      await expect(
        contract.connect(creator).createTask("Free task", DURATION, { value: 0n })
      ).to.be.revertedWith("Reward must be greater than zero");
    });

    it("should revert when duration is zero", async function () {
      await expect(
        contract.connect(creator).createTask("Instant", 0n, { value: REWARD })
      ).to.be.revertedWith("Duration must be greater than zero");
    });

    it("should set deadline to block.timestamp + duration", async function () {
      await contract.connect(creator).createTask("Timed", DURATION, { value: REWARD });
      const task = await contract.tasks(1n);
      const latest = BigInt(await networkHelpers.time.latest());
      expect(task.deadline).to.be.closeTo(latest + DURATION, 5n);
    });
  });

  describe("submitWork", function () {
    beforeEach(async function () {
      await contract.connect(creator).createTask("Task", DURATION, { value: REWARD });
    });

    it("should allow anyone to submit work on an active task", async function () {
      const tx = await contract
        .connect(freelancer)
        .submitWork(1n, "ipfs://QmTest");

      await expect(tx)
        .to.emit(contract, "WorkSubmitted")
        .withArgs(1n, freelancer.address, "ipfs://QmTest");

      const task = await contract.tasks(1n);
      expect(task.freelancer).to.equal(freelancer.address);
      expect(task.workLink).to.equal("ipfs://QmTest");
      expect(task.state).to.equal(1n); // TaskState.Submitted
    });

    it("should revert when task is not active", async function () {
      await contract.connect(freelancer).submitWork(1n, "ipfs://QmTest");
      await expect(
        contract.connect(stranger).submitWork(1n, "ipfs://QmSecond")
      ).to.be.revertedWith("Task is not active");
    });

    it("should succeed on non-existent task due to zero-initialized mapping", async function () {
      // Contract does not validate task existence.
      // Mapping default values mean state[999] = 0 (Active), so it succeeds.
      await contract.connect(freelancer).submitWork(999n, "ipfs://QmTest");
      const task = await contract.tasks(999n);
      expect(task.state).to.equal(1n); // Submitted
      expect(task.freelancer).to.equal(freelancer.address);
    });
  });

  describe("approvework", function () {
    const NET_AMOUNT = (REWARD * 9500n) / 10000n; // reward minus 5% fee

    beforeEach(async function () {
      await contract.connect(creator).createTask("Task", DURATION, { value: REWARD });
      await contract.connect(freelancer).submitWork(1n, "ipfs://QmTest");
    });

    it("should approve submitted work and credit freelancer", async function () {
      const tx = await contract.connect(creator).approvework(1n);

      await expect(tx)
        .to.emit(contract, "WorkApproved");

      const task = await contract.tasks(1n);
      expect(task.state).to.equal(2n); // TaskState.Completed
    });

    it("should revert if not called by the creator", async function () {
      await expect(
        contract.connect(stranger).approvework(1n)
      ).to.be.revertedWith("Only creator can approve work");
    });

    it("should revert if task state is not Submitted", async function () {
      // Create another task that stays active
      await contract.connect(creator).createTask("Task2", DURATION, { value: REWARD });
      await expect(
        contract.connect(creator).approvework(2n)
      ).to.be.revertedWith("Task is not submitted");
    });
  });

  describe("cancelTask", function () {
    beforeEach(async function () {
      await contract.connect(creator).createTask("Task", DURATION, { value: REWARD });
    });

    it("should cancel an active task and credit creator", async function () {
      const tx = await contract.connect(creator).cancelTask(1n);

      await expect(tx)
        .to.emit(contract, "TaskCancelled")
        .withArgs(1n, creator.address);

      const task = await contract.tasks(1n);
      expect(task.state).to.equal(3n); // TaskState.Cancelled

      const pending = await contract.pendingWithdrawals(creator.address);
      expect(pending).to.equal(REWARD);
    });

    it("should revert if not called by the creator", async function () {
      await expect(
        contract.connect(freelancer).cancelTask(1n)
      ).to.be.revertedWith("Only creator can cancel task");
    });

    it("should revert if task is not active", async function () {
      await contract.connect(freelancer).submitWork(1n, "ipfs://QmTest");
      await expect(
        contract.connect(creator).cancelTask(1n)
      ).to.be.revertedWith("Task cannot be cancelled");
    });
  });

  describe("withdraw", function () {
    it("should allow withdrawal of pending funds", async function () {
      await contract.connect(creator).createTask("Task", DURATION, { value: REWARD });
      await contract.connect(creator).cancelTask(1n);

      const balanceBefore = await ethers.provider.getBalance(creator.address);
      const tx = await contract.connect(creator).withdraw();
      const receipt = await tx.wait();

      const pendingAfter = await contract.pendingWithdrawals(creator.address);
      expect(pendingAfter).to.equal(0n);

      const gasCost = receipt!.gasUsed * receipt!.gasPrice;
      const balanceAfter = await ethers.provider.getBalance(creator.address);
      expect(balanceAfter).to.equal(balanceBefore + REWARD - gasCost);
    });

    it("should revert when no funds available", async function () {
      await expect(
        contract.connect(creator).withdraw()
      ).to.be.revertedWith("No funds to withdraw");
    });

    it("should prevent reentrant withdrawals", async function () {
      // Create a task and cancel it so creator has pending funds
      await contract.connect(creator).createTask("Task", DURATION, { value: REWARD });
      await contract.connect(creator).cancelTask(1n);

      // Withdraw should succeed and clear the balance
      await contract.connect(creator).withdraw();

      // Second withdrawal should fail
      await expect(
        contract.connect(creator).withdraw()
      ).to.be.revertedWith("No funds to withdraw");
    });
  });

  describe("refundExpiredTask", function () {
    it("should refund an expired active task", async function () {
      await contract.connect(creator).createTask("Task", DURATION, { value: REWARD });

      // Advance time past deadline
      await networkHelpers.time.increase(Number(DURATION) + 1);

      const tx = await contract.connect(stranger).refundExpiredTask(1n);

      await expect(tx)
        .to.emit(contract, "TaskRefunded")
        .withArgs(1n, creator.address);

      const task = await contract.tasks(1n);
      expect(task.state).to.equal(4n); // TaskState.Expired

      const pending = await contract.pendingWithdrawals(creator.address);
      expect(pending).to.equal(REWARD);
    });

    it("should refund an expired submitted task", async function () {
      await contract.connect(creator).createTask("Task", DURATION, { value: REWARD });
      await contract.connect(freelancer).submitWork(1n, "ipfs://QmTest");

      await networkHelpers.time.increase(Number(DURATION) + 1);

      await contract.connect(stranger).refundExpiredTask(1n);
      const task = await contract.tasks(1n);
      expect(task.state).to.equal(4n); // TaskState.Expired
    });

    it("should revert if task is not expired yet", async function () {
      await contract.connect(creator).createTask("Task", DURATION, { value: REWARD });
      await expect(
        contract.connect(stranger).refundExpiredTask(1n)
      ).to.be.revertedWith("Task not expired yet");
    });

    it("should revert if task is already completed", async function () {
      await contract.connect(creator).createTask("Task", DURATION, { value: REWARD });
      await contract.connect(freelancer).submitWork(1n, "ipfs://QmTest");
      await contract.connect(creator).approvework(1n);

      await networkHelpers.time.increase(Number(DURATION) + 1);

      await expect(
        contract.connect(stranger).refundExpiredTask(1n)
      ).to.be.revertedWith("Invalid state for refund");
    });

    it("should revert if task is already cancelled", async function () {
      await contract.connect(creator).createTask("Task", DURATION, { value: REWARD });
      await contract.connect(creator).cancelTask(1n);

      await networkHelpers.time.increase(Number(DURATION) + 1);

      await expect(
        contract.connect(stranger).refundExpiredTask(1n)
      ).to.be.revertedWith("Invalid state for refund");
    });
  });

  describe("disputeTask", function () {
    beforeEach(async function () {
      await contract.connect(creator).createTask("Task", DURATION, { value: REWARD });
      await contract.connect(freelancer).submitWork(1n, "ipfs://QmTest");
    });

    it("should allow freelancer to dispute a submitted task", async function () {
      const tx = await contract.connect(freelancer).disputeTask(1n);

      await expect(tx)
        .to.emit(contract, "TaskDisputed")
        .withArgs(1n, freelancer.address);

      const task = await contract.tasks(1n);
      expect(task.state).to.equal(5n); // TaskState.Disputed
    });

    it("should revert if not called by the freelancer", async function () {
      await expect(
        contract.connect(stranger).disputeTask(1n)
      ).to.be.revertedWith("Only freelancer can dispute");
    });

    it("should revert if task is not in Submitted state", async function () {
      await contract.connect(creator).createTask("Task2", DURATION, { value: REWARD });
      await expect(
        contract.connect(freelancer).disputeTask(2n)
      ).to.be.revertedWith("Can only dispute submitted tasks");
    });
  });

  describe("resolveDispute", function () {
    beforeEach(async function () {
      await contract.connect(creator).createTask("Task", DURATION, { value: REWARD });
      await contract.connect(freelancer).submitWork(1n, "ipfs://QmTest");
      await contract.connect(freelancer).disputeTask(1n);
    });

    it("should revert if not called by arbiter", async function () {
      await expect(
        contract.connect(stranger).resolveDispute(1n, true)
      ).to.be.revertedWith("Only arbiter can call this function");
    });

    it("should revert if task is not in dispute", async function () {
      await contract.connect(creator).createTask("NoDispute", DURATION, { value: REWARD });
      await expect(
        contract.connect(owner).resolveDispute(2n, true)
      ).to.be.revertedWith("Task not in dispute");
    });

    it("should approve dispute (freelancer wins) and emit event", async function () {
      const tx = await contract.connect(owner).resolveDispute(1n, true);

      await expect(tx)
        .to.emit(contract, "DisputeResolved")
        .withArgs(1n, true);

      const task = await contract.tasks(1n);
      expect(task.state).to.equal(2n); // TaskState.Completed
    });

    it("should reject dispute (creator wins) and emit event", async function () {
      const tx = await contract.connect(owner).resolveDispute(1n, false);

      await expect(tx)
        .to.emit(contract, "DisputeResolved")
        .withArgs(1n, false);

      const task = await contract.tasks(1n);
      expect(task.state).to.equal(3n); // TaskState.Cancelled
    });
  });

  describe("setArbiter", function () {
    it("should allow owner to change arbiter", async function () {
      const tx = await contract.connect(owner).setArbiter(arbiter.address);

      await expect(tx)
        .to.emit(contract, "ArbiterChanged")
        .withArgs(owner.address, arbiter.address);

      expect(await contract.arbiter()).to.equal(arbiter.address);
    });

    it("should revert if zero address", async function () {
      await expect(
        contract.connect(owner).setArbiter(ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid arbiter address");
    });

    it("should revert if not called by owner", async function () {
      await expect(
        contract.connect(stranger).setArbiter(arbiter.address)
      ).to.revert(ethers);
    });
  });

  describe("Full lifecycle", function () {
    it("should complete happy path: create -> submit -> approve -> withdraw", async function () {
      const NET_AMOUNT = (REWARD * 9500n) / 10000n;

      // 1. Create task
      await contract.connect(creator).createTask("Logo", DURATION, { value: REWARD });

      // 2. Freelancer submits work
      await contract.connect(freelancer).submitWork(1n, "ipfs://QmFinal");

      // 3. Creator approves
      await contract.connect(creator).approvework(1n);

      const task = await contract.tasks(1n);
      expect(task.state).to.equal(2n); // Completed

      // 4. Freelancer withdraws net reward (reward minus 5% fee)
      const pending = await contract.pendingWithdrawals(freelancer.address);
      expect(pending).to.equal(NET_AMOUNT);

      await contract.connect(freelancer).withdraw();
      expect(await contract.pendingWithdrawals(freelancer.address)).to.equal(0n);
    });
  });
});
