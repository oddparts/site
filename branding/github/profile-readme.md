<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./readme-header-dark.png">
  <img src="./readme-header-light.png" alt="Odd Parts" width="960">
</picture>

Open-source tools from Odd Parts.

## UniFi

Run your UniFi network as code, or test software against a UniFi controller. [oddparts.dev/unifi](https://oddparts.dev/unifi) shows how the pieces fit together and which versions work together.

| To | Use |
| --- | --- |
| capture a live network into OpenTofu code, and keep up with changes made in the UI | [ubitofu](https://github.com/oddparts/ubitofu) |
| apply that code to the controller | [terraform-provider-unifi](https://github.com/oddparts/terraform-provider-unifi) |
| talk to a controller from Go | [go-unifi](https://github.com/oddparts/go-unifi) |
| start a real controller in a container, for tests | [unifi-containers](https://github.com/oddparts/unifi-containers) |
| give it devices without hardware | [unifi-emu](https://github.com/oddparts/unifi-emu) |

Everything else is in the [repositories](https://github.com/orgs/oddparts/repositories).
