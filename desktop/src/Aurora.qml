import QtQuick
import QtQuick.Shapes
import "Palette.js" as P

Item {
    id: root
    clip: true

    Repeater {
        model: [[P.grape, -0.14, -0.18, 0], [P.sky, 0.62, -0.1, 6000], [P.mint, 0.25, 0.62, 12000]]
        Shape {
            id: blob
            property real size: Math.max(root.width, root.height) * 0.62
            width: size
            height: size
            x: root.width * modelData[1]
            y: root.height * modelData[2]
            opacity: 0.16
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeWidth: 0
                strokeColor: "transparent"
                fillGradient: RadialGradient {
                    centerX: blob.size / 2; centerY: blob.size / 2
                    centerRadius: blob.size / 2
                    focalX: centerX; focalY: centerY
                    GradientStop { position: 0; color: modelData[0] }
                    GradientStop { position: 1; color: "transparent" }
                }
                PathRectangle { x: 0; y: 0; width: blob.size; height: blob.size }
            }
            SequentialAnimation on scale {
                loops: Animation.Infinite
                PauseAnimation { duration: modelData[3] / 4 }
                NumberAnimation { from: 1; to: 1.14; duration: 9000; easing.type: Easing.InOutSine }
                NumberAnimation { from: 1.14; to: 1; duration: 9000; easing.type: Easing.InOutSine }
            }
        }
    }
}
