import QtQuick
import "Palette.js" as P

Rectangle {
    id: root

    property bool leaving: false
    signal finished()

    color: glass ? P.glassBg : P.bg
    opacity: leaving ? 0 : 1
    visible: opacity > 0
    scale: leaving ? 1.04 : 1
    Behavior on opacity { NumberAnimation { duration: 460; easing.type: Easing.OutCubic } }
    Behavior on scale { NumberAnimation { duration: 460; easing.type: Easing.OutCubic } }

    Aurora { anchors.fill: parent }

    Column {
        anchors.centerIn: parent
        spacing: 0

        HugzMascot {
            id: face
            logo: true
            size: 128
            mood: root.leaving ? "happy" : "idle"
            anchors.horizontalCenter: parent.horizontalCenter
            scale: 0
            rotation: -20
            SequentialAnimation on scale {
                PauseAnimation { duration: 550 }
                NumberAnimation { to: 1; duration: 800; easing.type: Easing.OutBack; easing.overshoot: 2.2 }
            }
            NumberAnimation on rotation { from: -20; to: 0; duration: 1300; easing.type: Easing.OutBack }
        }

        Item { width: 1; height: 30 }

        Row {
            id: crew
            spacing: 14
            anchors.horizontalCenter: parent.horizontalCenter
            height: 50
            Repeater {
                model: [["coral", "pill"], ["sun", "arch"], ["mint", "squircle"], ["sky", "circle"], ["grape", "egg"], ["pink", "tilt"]]
                HugzMascot {
                    id: crewMember
                    hugColor: modelData[0]
                    shape: modelData[1]
                    size: 44
                    opacity: 0
                    y: -90
                    SequentialAnimation {
                        running: true
                        PauseAnimation { duration: index * 85 }
                        ParallelAnimation {
                            NumberAnimation { target: crewMember; property: "y"; to: 0; duration: 850; easing.type: Easing.OutBounce }
                            NumberAnimation { target: crewMember; property: "opacity"; to: 1; duration: 300 }
                        }
                    }
                }
            }
        }

        Item { width: 1; height: 26 }

        Text {
            text: "hugz"
            font.family: P.display
            font.pixelSize: 46
            font.weight: Font.ExtraBold
            font.letterSpacing: -1.4
            color: P.fg
            anchors.horizontalCenter: parent.horizontalCenter
            opacity: 0
            SequentialAnimation on opacity {
                PauseAnimation { duration: 1000 }
                NumberAnimation { to: 1; duration: 700 }
            }
        }

        Item { width: 1; height: 18 }

        Row {
            spacing: 10
            anchors.horizontalCenter: parent.horizontalCenter
            opacity: 0
            SequentialAnimation on opacity {
                PauseAnimation { duration: 1200 }
                NumberAnimation { to: 1; duration: 600 }
            }
            Row {
                spacing: 5
                anchors.verticalCenter: parent.verticalCenter
                Repeater {
                    model: [P.coral, P.sun, P.mint]
                    Rectangle {
                        width: 7; height: 7; radius: 3.5
                        color: modelData
                        SequentialAnimation on opacity {
                            loops: Animation.Infinite
                            PauseAnimation { duration: index * 160 }
                            NumberAnimation { from: 0.25; to: 1; duration: 400 }
                            NumberAnimation { from: 1; to: 0.25; duration: 400 }
                            PauseAnimation { duration: 320 - index * 160 }
                        }
                    }
                }
            }
            Text {
                text: session.ready ? qsTr("Here we go") : qsTr("Waking up your Hugz")
                color: P.muted
                font.family: P.body
                font.pixelSize: 14
            }
        }
    }

    Timer {
        interval: 2100
        running: true
        onTriggered: root.finished()
    }
}
