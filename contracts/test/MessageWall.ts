import { expect } from "chai";
import { network } from "hardhat";
const { ethers, networkHelpers } = await network.create();

describe("MessageWall", function () {
  async function deploy() {
    const [owner, alice, bob] = await ethers.getSigners();
    const wall = await ethers.deployContract("MessageWall");
    return { wall, owner, alice, bob };
  }

  it("posts a message and emits MessagePosted with the tip", async function () {
    const { wall, alice } = await networkHelpers.loadFixture(deploy);
    await expect(wall.connect(alice).post("hello", { value: 5n }))
      .to.emit(wall, "MessagePosted").withArgs(1n, alice.address, "hello", 5n);
  });
  it("accepts a post with no tip", async function () {
    const { wall, alice } = await networkHelpers.loadFixture(deploy);
    await expect(wall.connect(alice).post("free")).to.emit(wall, "MessagePosted").withArgs(1n, alice.address, "free", 0n);
  });
  it("increments message ids", async function () {
    const { wall, alice } = await networkHelpers.loadFixture(deploy);
    await wall.connect(alice).post("one");
    await wall.connect(alice).post("two");
    expect(await wall.messageCount()).to.equal(2n);
  });
  it("reverts on an empty message", async function () {
    const { wall, alice } = await networkHelpers.loadFixture(deploy);
    await expect(wall.connect(alice).post("")).to.be.revertedWithCustomError(wall, "EmptyMessage");
  });
  it("reverts on a message longer than 280 bytes", async function () {
    const { wall, alice } = await networkHelpers.loadFixture(deploy);
    await expect(wall.connect(alice).post("x".repeat(281))).to.be.revertedWithCustomError(wall, "MessageTooLong");
  });
  it("likes a message and emits MessageLiked", async function () {
    const { wall, alice, bob } = await networkHelpers.loadFixture(deploy);
    await wall.connect(alice).post("hi");
    await expect(wall.connect(bob).like(1n)).to.emit(wall, "MessageLiked").withArgs(1n, bob.address);
  });
  it("reverts when liking twice", async function () {
    const { wall, alice, bob } = await networkHelpers.loadFixture(deploy);
    await wall.connect(alice).post("hi");
    await wall.connect(bob).like(1n);
    await expect(wall.connect(bob).like(1n)).to.be.revertedWithCustomError(wall, "AlreadyLiked");
  });
  it("reverts when liking a missing message", async function () {
    const { wall, bob } = await networkHelpers.loadFixture(deploy);
    await expect(wall.connect(bob).like(1n)).to.be.revertedWithCustomError(wall, "MessageNotFound");
  });
  it("lets the owner withdraw collected tips", async function () {
    const { wall, owner, alice } = await networkHelpers.loadFixture(deploy);
    await wall.connect(alice).post("tip", { value: 10n });
    await expect(wall.connect(owner).withdraw()).to.changeEtherBalance(ethers, owner, 10n);
  });
  it("reverts when a non-owner withdraws", async function () {
    const { wall, alice } = await networkHelpers.loadFixture(deploy);
    await expect(wall.connect(alice).withdraw()).to.be.revertedWithCustomError(wall, "NotOwner");
  });
  it("reverts when there is nothing to withdraw", async function () {
    const { wall, owner } = await networkHelpers.loadFixture(deploy);
    await expect(wall.connect(owner).withdraw()).to.be.revertedWithCustomError(wall, "NothingToWithdraw");
  });
});