import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";
export default buildModule("MessageWallModule", (m) => ({ wall: m.contract("MessageWall") }));
