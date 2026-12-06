# App icon

The 1024×1024 master icon is `icon-1024.png` (sRGB, opaque, no alpha). It is a re-encode of Brenden's neon HOLD / RIGHT art. The iOS asset catalog uses that single 1024 image at:

`ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`

To swap the icon, overwrite `icon-1024.png` with a 1024×1024 sRGB PNG (no alpha) and copy it to that AppIcon path. The Xcode 14+ template only needs the one 1024 image.

The launch screen is a plain cabinet-blue (`#071833`) view, with no logo. The cabinet then appears after safe-area insets are applied (see `html.native` / `native-ready` in `src/styles.css`).
