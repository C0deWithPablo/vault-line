// SPDX-License-Identifier: MIT

pragma solidity 0.8.33;

import "forge-std/Test.sol";
import "../src/VaultLine.sol";

contract VaultLineTest is Test {
    VaultLine public vault;

    uint256 public maxBalance = 20 ether;
    address public admin = vm.addr(1);

    address public user = vm.addr(2);

    function setUp() public {
        vault = new VaultLine(maxBalance, admin);
    }

    function testVaultLineSuccessfullyDeployed() public view {
        assert(address(vault) != address(0));
    }

    function testOnlyAdminCanMofidyMaxBalance() public {
        vm.startPrank(user);

        vm.expectRevert();
        vault.modifyMaxBalance(10 ether);

        vm.stopPrank();
    }

    function testModifyMaxBalanceOk() public {
        vm.startPrank(admin);

        uint256 newMaxBalance = 12 ether;
        vault.modifyMaxBalance(newMaxBalance);

        assertEq(vault.maxBalance(), newMaxBalance);
    }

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

    function testMaxBalanceExceeded() public {
        vm.startPrank(user);

        uint256 etherAmount = 21 ether;
        vm.deal(user, etherAmount);

        vm.expectRevert("Max balance reached");
        vault.depositEther{value: etherAmount}();

        vm.stopPrank();
    }

    function testCannotWithdrawMoreThanBalance() public {
        vm.startPrank(user);
        vm.deal(user, 10 ether);

        vault.depositEther{value: 10 ether}();
        vm.expectRevert("Not enough ether");
        vault.withdrawEther(12 ether);

        vm.stopPrank();
    }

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

    function testFuzzingSetNewMaxBalanceCorrectly(uint256 newMaxBalance_) public {
        vm.startPrank(admin);

        vault.modifyMaxBalance(newMaxBalance_);

        vm.stopPrank();
    }

    function testCannotCreateGoalWithoutName() public {
        vm.startPrank(user);

        vm.expectRevert("Goal must have a name");
        vault.createGoal("", 12);

        vm.stopPrank();
    }

    function testCreateGoalAmountMustBePositive() public {
        vm.startPrank(user);

        vm.expectRevert("Target amount must be positive");
        vault.createGoal("TEST", 0);

        vm.stopPrank();
    }

    function testCreateGoalCannotBeActive() public {
        vm.startPrank(user);

        vault.createGoal("TEST", 12);
        vm.expectRevert("Goal exists");
        vault.createGoal("TEST2", 1);

        vm.stopPrank();
    }

    function testCreateGoalOk() public {
        vm.startPrank(user);

        vault.createGoal("TEST", 12);

        assertEq(vault.getGoal().name, "TEST");
        assertEq(vault.getGoal().targetAmount, 12);
        assertEq(vault.getGoal().savedAmount, 0);
        assert(vault.getGoal().isActive);

        vm.stopPrank();
    }

    function testCannotAddEtherGoNonActiveGoal() public {
        vm.startPrank(user);

        vm.expectRevert("Goal is not active");
        vault.addEtherToGoal(12);

        vm.stopPrank();
    }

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

    function testCannotWithdrawEtherFromNonActiveGoal() public {
        vm.startPrank(user);

        vm.expectRevert("Goal is not active");
        vault.withdrawEtherFromGoal(12);

        vm.stopPrank();
    }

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

    function testCannotCancelNonActiveGoal() public {
        vm.startPrank(user);

        vm.expectRevert("Goal is not active");
        vault.cancelGoal();

        vm.stopPrank();
    }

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
