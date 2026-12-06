# App icon

The 1024×1024 master icon lives here as `icon-1024.png`. The iOS asset catalog uses a single 1024 image at:

`ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`

To swap the icon, overwrite `icon-1024.png` and copy it to that AppIcon path. The launch-screen mark (`LaunchLogo` in the same asset catalog, plus the storyboard) is separate and only needs a change if the new art should also appear on the launch screen.

Do not edit the catalog by hand for extra sizes: the Xcode 14+ template only needs the 1024 image.
