# App icon

The 1024×1024 master icon is `icon-1024.png` (sRGB, opaque, no alpha). It is a re-encode of Brenden's neon HOLD / RIGHT art. The iOS asset catalog uses that single 1024 image at:

`ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`

To swap the icon, overwrite `icon-1024.png` with a 1024×1024 sRGB PNG (no alpha) and copy it to that AppIcon path. The Xcode 14+ template only needs the one 1024 image.

The launch-screen mark is separate: the neon spade alone (no brick, no wordmark) in `LaunchLogo.imageset`, centered on the cabinet-blue storyboard background.
