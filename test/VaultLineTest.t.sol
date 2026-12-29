// SPDX-License-Identifier: MIT

pragma solidity 0.8.33;

import "forge-std/Test.sol";
import "../src/VaultLine.sol";

/// @title VaultLine tests
/// @dev Exercises balance operations, ownership restrictions, and savings goals.
contract VaultLineTest is Test {
    VaultLine public vault;

    uint256 public maxBalance = 20 ether;
    address public admin = vm.addr(1);

    address public user = vm.addr(2);

    /// @dev Deploys a fresh vault with the configured owner and maximum for each test.
    function setUp() public {
        vault = new VaultLine(maxBalance, admin);
    }

    /// @dev Checks that the deployed vault has a nonzero address.
    function testVaultLineSuccessfullyDeployed() public view {
        assert(address(vault) != address(0));
    }

    /// @dev Checks that a non-owner cannot modify the maximum balance.
    function testOnlyAdminCanMofidyMaxBalance() public {
        vm.startPrank(user);

        vm.expectRevert();
        vault.modifyMaxBalance(10 ether);

        vm.stopPrank();
    }

    /// @dev Checks that the owner can update the maximum balance.
    function testModifyMaxBalanceOk() public {
        vm.startPrank(admin);

        uint256 newMaxBalance = 12 ether;
        vault.modifyMaxBalance(newMaxBalance);

        assertEq(vault.maxBalance(), newMaxBalance);
    }

    /// @dev Checks that a deposit increases the user's recorded balance.
    function testDespositEtherOk() public {
        vm.startPrank(user);

        uint256 etherAmount = 10 ether;
        vm.deal(user, etherAmount);

        uint256 etherAmountBefore = vault.userBalance(user);
        vault.depositEther{value: etherAmount}();
        uint256 etherAmountAfter = vault.userBalance(user);

        assertEq(etherAmountAfter - etherAmountBefore, etherAmount);

        vm.stopPrank();
    }

    /// @dev Checks that a deposit exceeding the maximum balance reverts.
    function testMaxBalanceExceeded() public {
        vm.startPrank(user);

        uint256 etherAmount = 21 ether;
        vm.deal(user, etherAmount);

        vm.expectRevert("Max balance reached");
        vault.depositEther{value: etherAmount}();

        vm.stopPrank();
    }

    /// @dev Checks that withdrawing more than the available balance reverts.
    function testCannotWithdrawMoreThanBalance() public {
        vm.startPrank(user);
        vm.deal(user, 10 ether);

        vault.depositEther{value: 10 ether}();
        vm.expectRevert("Not enough ether");
        vault.withdrawEther(12 ether);

        vm.stopPrank();
    }

    /// @dev Checks that a successful withdrawal reduces the user's recorded balance.
    function testWithdrawEtherOk() public {
        vm.startPrank(user);

        uint256 etherAmount = 10 ether;
        vm.deal(user, etherAmount);

        uint256 etherAmountBefore = vault.userBalance(user);
        vault.depositEther{value: etherAmount}();
        uint256 etherAmountAfter = vault.userBalance(user);

        assertEq(etherAmountAfter - etherAmountBefore, etherAmount);

        uint256 etherAmountBeforeWithdraw = vault.userBalance(user);
        uint256 amountWithdraw = 5 ether;
        vault.withdrawEther(amountWithdraw);
        uint256 etherAmountAfterWithdraw = vault.userBalance(user);

        assertEq(etherAmountBeforeWithdraw - etherAmountAfterWithdraw, amountWithdraw);

        vm.stopPrank();
    }

    /// @dev A mocked failed recipient call reverts the withdrawal and preserves the recorded balance.
    function testWithdrawRevertsWhenTransferFails() public {
        vm.startPrank(user);
        uint256 amount = 1 ether;
        vm.deal(user, amount);

        vault.depositEther{value: amount}();

        // Simula que la llamada con calldata vacío al usuario revierte.
        vm.mockCallRevert(user, bytes(""), bytes(""));

        vm.expectRevert("Transfer failed");
        vault.withdrawEther(amount);

        assertEq(vault.userBalance(user), amount);
    }

    /// @dev Fuzzes owner updates without asserting the resulting maximum.
    /// @param newMaxBalance_ Candidate maximum in wei.
    function testFuzzingSetNewMaxBalanceCorrectly(uint256 newMaxBalance_) public {
        vm.startPrank(admin);

        vault.modifyMaxBalance(newMaxBalance_);

        vm.stopPrank();
    }

    /// @dev Checks that creating a goal with an empty name reverts.
    function testCannotCreateGoalWithoutName() public {
        vm.startPrank(user);

        vm.expectRevert("Goal must have a name");
        vault.createGoal("", 12);

        vm.stopPrank();
    }

    /// @dev Checks that creating a goal with a zero target reverts.
    function testCreateGoalAmountMustBePositive() public {
        vm.startPrank(user);

        vm.expectRevert("Target amount must be positive");
        vault.createGoal("TEST", 0);

        vm.stopPrank();
    }

    /// @dev Checks that a user cannot create a second active goal.
    function testCreateGoalCannotBeActive() public {
        vm.startPrank(user);

        vault.createGoal("TEST", 12);
        vm.expectRevert("Goal exists");
        vault.createGoal("TEST2", 1);

        vm.stopPrank();
    }

    /// @dev Checks the initial fields of a newly created goal.
    function testCreateGoalOk() public {
        vm.startPrank(user);

        vault.createGoal("TEST", 12);

        assertEq(vault.getGoal().name, "TEST");
        assertEq(vault.getGoal().targetAmount, 12);
        assertEq(vault.getGoal().savedAmount, 0);
        assert(vault.getGoal().isActive);

        vm.stopPrank();
    }

    /// @dev Checks that allocating funds without an active goal reverts.
    function testCannotAddEtherGoNonActiveGoal() public {
        vm.startPrank(user);

        vm.expectRevert("Goal is not active");
        vault.addEtherToGoal(12);

        vm.stopPrank();
    }

    /// @dev Checks that allocating a zero amount to a goal reverts.
    function testCannotAddNegativeAmountToGoal() public {
        vm.startPrank(user);

        vault.createGoal("TEST", 12);

        assertEq(vault.getGoal().name, "TEST");
        assertEq(vault.getGoal().targetAmount, 12);
        assertEq(vault.getGoal().savedAmount, 0);
        assert(vault.getGoal().isActive);

        vm.expectRevert("Amount must be positive");
        vault.addEtherToGoal(0);

        vm.stopPrank();
    }

    /// @dev Checks that allocating more than the available balance to a goal reverts.
    function testCannotMoreThanUserBalanceToGoal() public {
        vm.startPrank(user);

        uint256 etherAmount = 10 ether;
        vm.deal(user, etherAmount);

        uint256 etherAmountBefore = vault.userBalance(user);
        vault.depositEther{value: etherAmount}();
        uint256 etherAmountAfter = vault.userBalance(user);

        assertEq(etherAmountAfter - etherAmountBefore, etherAmount);

        vault.createGoal("TEST", 12);

        assertEq(vault.getGoal().name, "TEST");
        assertEq(vault.getGoal().targetAmount, 12);
        assertEq(vault.getGoal().savedAmount, 0);
        assert(vault.getGoal().isActive);

        vm.expectRevert("Cannot save more than balance");
        vault.addEtherToGoal(11 ether);

        vm.stopPrank();
    }

    /// @dev Checks that allocating funds decreases available balance and increases goal savings.
    function testAddEtherToGoalOk() public {
        vm.startPrank(user);

        uint256 etherAmount = 20 ether;
        vm.deal(user, etherAmount);

        uint256 etherAmountBefore = vault.userBalance(user);
        vault.depositEther{value: etherAmount}();
        uint256 etherAmountAfter = vault.userBalance(user);

        assertEq(etherAmountAfter - etherAmountBefore, etherAmount);

        vault.createGoal("TEST", 12);

        assertEq(vault.getGoal().name, "TEST");
        assertEq(vault.getGoal().targetAmount, 12);
        assertEq(vault.getGoal().savedAmount, 0);
        assert(vault.getGoal().isActive);

        vault.addEtherToGoal(11 ether);
        uint256 userBalanceAfter = vault.userBalance(user);
        uint256 goalBalanceAfter = vault.getGoal().savedAmount;

        assertEq(userBalanceAfter, 9 ether);
        assertEq(goalBalanceAfter, 11 ether);

        vm.stopPrank();
    }

    /// @dev Checks that moving funds from a nonexistent goal reverts.
    function testCannotWithdrawEtherFromNonActiveGoal() public {
        vm.startPrank(user);

        vm.expectRevert("Goal is not active");
        vault.withdrawEtherFromGoal(12);

        vm.stopPrank();
    }

    /// @dev Checks that moving a zero amount from a goal reverts.
    function testCannotWithdrawNegativeAmountFromGoal() public {
        vm.startPrank(user);

        vault.createGoal("TEST", 12);

        assertEq(vault.getGoal().name, "TEST");
        assertEq(vault.getGoal().targetAmount, 12);
        assertEq(vault.getGoal().savedAmount, 0);
        assert(vault.getGoal().isActive);

        vm.expectRevert("Amount must be positive");
        vault.withdrawEtherFromGoal(0);

        vm.stopPrank();
    }

    /// @dev Checks that moving more than the goal's saved amount reverts.
    function testCannotWithdrawMoreThanSavedAmount() public {
        vm.startPrank(user);

        uint256 etherAmount = 20 ether;
        vm.deal(user, etherAmount);

        uint256 etherAmountBefore = vault.userBalance(user);
        vault.depositEther{value: etherAmount}();
        uint256 etherAmountAfter = vault.userBalance(user);

        assertEq(etherAmountAfter - etherAmountBefore, etherAmount);

        vault.createGoal("TEST", 12);

        assertEq(vault.getGoal().name, "TEST");
        assertEq(vault.getGoal().targetAmount, 12);
        assertEq(vault.getGoal().savedAmount, 0);
        assert(vault.getGoal().isActive);

        vault.addEtherToGoal(11 ether);
        uint256 userBalanceAfter = vault.userBalance(user);
        uint256 goalBalanceAfter = vault.getGoal().savedAmount;

        assertEq(userBalanceAfter, 9 ether);
        assertEq(goalBalanceAfter, 11 ether);

        vm.expectRevert("Not enough saved amount");
        vault.withdrawEtherFromGoal(12 ether);

        vm.stopPrank();
    }

    /// @dev Checks that moving funds from a goal restores the available balance.
    function testWithdrawEtherFromGoalOk() public {
        vm.startPrank(user);

        uint256 etherAmount = 20 ether;
        vm.deal(user, etherAmount);

        uint256 etherAmountBefore = vault.userBalance(user);
        vault.depositEther{value: etherAmount}();
        uint256 etherAmountAfter = vault.userBalance(user);

        assertEq(etherAmountAfter - etherAmountBefore, etherAmount);

        vault.createGoal("TEST", 12);

        assertEq(vault.getGoal().name, "TEST");
        assertEq(vault.getGoal().targetAmount, 12);
        assertEq(vault.getGoal().savedAmount, 0);
        assert(vault.getGoal().isActive);

        vault.addEtherToGoal(11 ether);
        uint256 userBalanceAfter = vault.userBalance(user);
        uint256 goalBalanceAfter = vault.getGoal().savedAmount;

        assertEq(userBalanceAfter, 9 ether);
        assertEq(goalBalanceAfter, 11 ether);

        vault.withdrawEtherFromGoal(8 ether);
        uint256 userBalanceAfterWithdraw = vault.userBalance(user);
        uint256 goalBalanceAfterWithdraw = vault.getGoal().savedAmount;

        assertEq(userBalanceAfterWithdraw, 17 ether);
        assertEq(goalBalanceAfterWithdraw, 3 ether);

        vm.stopPrank();
    }

    /// @dev Checks that canceling a nonexistent goal reverts.
    function testCannotCancelNonActiveGoal() public {
        vm.startPrank(user);

        vm.expectRevert("Goal is not active");
        vault.cancelGoal();

        vm.stopPrank();
    }

    /// @dev Checks that cancellation restores available funds and clears the goal.
    function testCancelGoalOk() public {
        vm.startPrank(user);

        uint256 etherAmount = 20 ether;
        vm.deal(user, etherAmount);

        uint256 etherAmountBefore = vault.userBalance(user);
        vault.depositEther{value: etherAmount}();
        uint256 etherAmountAfter = vault.userBalance(user);

        assertEq(etherAmountAfter - etherAmountBefore, etherAmount);

        vault.createGoal("TEST", 12);

        assertEq(vault.getGoal().name, "TEST");
        assertEq(vault.getGoal().targetAmount, 12);
        assertEq(vault.getGoal().savedAmount, 0);
        assert(vault.getGoal().isActive);

        vault.addEtherToGoal(11 ether);
        uint256 userBalanceBeforeCancel = vault.userBalance(user);
        uint256 goalBalanceBeforeCancel = vault.getGoal().savedAmount;

        assertEq(userBalanceBeforeCancel, 9 ether);
        assertEq(goalBalanceBeforeCancel, 11 ether);

        vault.cancelGoal();
        uint256 userBalanceAfterCancel = vault.userBalance(user);

        assertEq(userBalanceAfterCancel, 20 ether);
        assertEq(vault.getGoal().name, "");
        assertEq(vault.getGoal().targetAmount, 0);
        assertEq(vault.getGoal().savedAmount, 0);
        assert(vault.getGoal().isActive != true);

        vm.stopPrank();
    }
}
