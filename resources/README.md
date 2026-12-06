# App icon

The 1024×1024 master icon is `icon-1024.png` (sRGB, opaque, no alpha). It is Brenden's neon spade on the original dark brick, with the HOLD / RIGHT lettering removed so the home-screen label is not repeated on the icon. The spade is centered at about 73% of the canvas height. The iOS asset catalog uses that single 1024 image at:

`ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`

A 1024 preview and 180 / 120 / 60 px downscales live at `/workspace/jacks-shots/phase4/icon-spade-only.png` (and `icon-spade-only-180.png`, `-120.png`, `-60.png`).

To swap the icon, overwrite `icon-1024.png` with a 1024×1024 sRGB PNG (no alpha) and copy it to that AppIcon path. The Xcode 14+ template only needs the one 1024 image.

The launch screen matches the icon's color and mark: a solid `#060518` (the icon's dark brick, sampled from the image) with the neon spade alone, centered at 232×274 points. The same composition is held in the web view for 2.5 seconds (`LAUNCH_HOLD_MS`), then the cabinet fades in. The spade assets live in `LaunchLogo.imageset` and `src/ui/assets/launch-spade.png`.
