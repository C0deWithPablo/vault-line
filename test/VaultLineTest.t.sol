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

        assert(vault.maxBalance() == newMaxBalance);
    }

    function testDespositEtherOk() public {
        vm.startPrank(user);

        uint256 etherAmount = 10 ether;
        vm.deal(user, etherAmount);

        uint256 etherAmountBefore = vault.userBalance(user);
        vault.depositEther{value: etherAmount}();
        uint256 etherAmountAfter = vault.userBalance(user);

        assert(etherAmountAfter - etherAmountBefore == etherAmount);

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

        assert(etherAmountAfter - etherAmountBefore == etherAmount);

        uint256 etherAmountBeforeWithdraw = vault.userBalance(user);
        uint256 amountWithdraw = 5 ether;
        vault.withdrawEther(amountWithdraw);
        uint256 etherAmountAfterWithdraw = vault.userBalance(user);

        assert(etherAmountBeforeWithdraw - etherAmountAfterWithdraw == amountWithdraw);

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
}
