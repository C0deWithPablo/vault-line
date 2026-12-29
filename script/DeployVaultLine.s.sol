// SPDX-License-Identifier: MIT

pragma solidity 0.8.33;

import {Script} from "forge-std/Script.sol";
import {VaultLine} from "../src/VaultLine.sol";

/// @title VaultLine deployment script
/// @dev Uses PRIVATE_KEY for broadcasting and sets its corresponding address as owner.
contract DeployVaultLine is Script {
    /// @notice Deploys VaultLine with a maximum combined balance of 10 ether per address.
    /// @return The deployed VaultLine contract.
    function run() external returns (VaultLine) {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(deployerPrivateKey);

        uint256 maxBalance = 10 ether;
        address admin = vm.addr(deployerPrivateKey);

        VaultLine vaultLineDeployment = new VaultLine(maxBalance, admin);

        vm.stopBroadcast();
        return vaultLineDeployment;
    }
}
