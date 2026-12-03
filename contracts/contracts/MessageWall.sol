// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract MessageWall {
    uint256 public constant MAX_LENGTH = 280;

    address public immutable owner;
    uint256 public messageCount;
    mapping(uint256 => mapping(address => bool)) public hasLiked;

    event MessagePosted(uint256 indexed id, address indexed author, string message, uint256 tip);
    event MessageLiked(uint256 indexed id, address indexed liker);
    event Withdrawn(address indexed owner, uint256 amount);

    error EmptyMessage();
    error MessageTooLong();
    error MessageNotFound();
    error AlreadyLiked();
    error NotOwner();
    error NothingToWithdraw();
    error TransferFailed();

    constructor() {
        owner = msg.sender;
    }

    function post(string calldata message) external payable {
        uint256 len = bytes(message).length;
        if (len == 0) revert EmptyMessage();
        if (len > MAX_LENGTH) revert MessageTooLong();
        uint256 id = ++messageCount;
        emit MessagePosted(id, msg.sender, message, msg.value);
    }

    function like(uint256 id) external {
        if (id == 0 || id > messageCount) revert MessageNotFound();
        if (hasLiked[id][msg.sender]) revert AlreadyLiked();
        hasLiked[id][msg.sender] = true;
        emit MessageLiked(id, msg.sender);
    }

    function withdraw() external {
        if (msg.sender != owner) revert NotOwner();
        uint256 amount = address(this).balance;
        if (amount == 0) revert NothingToWithdraw();
        emit Withdrawn(owner, amount);
        (bool ok, ) = owner.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }
}
