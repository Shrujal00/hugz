import QtQuick
import "Palette.js" as P

Rectangle {
    id: root

    property var call: null
    property var agent: null
    signal answered(bool approved)

    color: Qt.rgba(0, 0, 0, 0.92)
    opacity: visible ? 1 : 0
    Behavior on opacity { NumberAnimation { duration: 260 } }

    MouseArea { anchors.fill: parent; hoverEnabled: true }

    Column {
        anchors.centerIn: parent
        width: Math.min(420, parent.width - 48)
        spacing: 0

        Item {
            width: 200; height: 200
            anchors.horizontalCenter: parent.horizontalCenter
            Repeater {
                model: 3
                Rectangle {
                    anchors.centerIn: parent
                    width: 120; height: 120; radius: 60
                    color: "transparent"
                    border.width: 2
                    border.color: root.agent ? P.hugColor(root.agent.color) : P.fg
                    opacity: 0
                    SequentialAnimation on scale {
                        running: root.visible
                        loops: Animation.Infinite
                        PauseAnimation { duration: index * 500 }
                        ParallelAnimation {
                            NumberAnimation { from: 0.9; to: 1.7; duration: 1500; easing.type: Easing.OutCubic }
                        }
                    }
                    SequentialAnimation on opacity {
                        running: root.visible
                        loops: Animation.Infinite
                        PauseAnimation { duration: index * 500 }
                        NumberAnimation { from: 0.6; to: 0; duration: 1500 }
                    }
                }
            }
            HugzMascot {
                anchors.centerIn: parent
                logo: !root.agent
                hugColor: root.agent ? root.agent.color : "mint"
                shape: root.agent ? root.agent.shape : "circle"
                size: 112
                SequentialAnimation on rotation {
                    running: root.visible
                    loops: Animation.Infinite
                    NumberAnimation { to: -6; duration: 90 }
                    NumberAnimation { to: 6; duration: 90 }
                    NumberAnimation { to: -4; duration: 90 }
                    NumberAnimation { to: 0; duration: 90 }
                    PauseAnimation { duration: 900 }
                }
            }
        }
        Item { width: 1; height: 14 }
        Text { anchors.horizontalCenter: parent.horizontalCenter; text: qsTr("%1 is calling").arg(root.agent ? root.agent.name : "Hugz"); color: P.muted; font.family: P.body; font.pixelSize: 15 }
        Item { width: 1; height: 8 }
        Text {
            width: parent.width; horizontalAlignment: Text.AlignHCenter; wrapMode: Text.WordWrap
            text: root.call && root.call.input ? (root.call.input.title || qsTr("Needs you")) : ""
            color: P.fg; font.family: P.display; font.pixelSize: 30; font.weight: Font.ExtraBold
        }
        Item { width: 1; height: 10 }
        Text {
            width: parent.width; horizontalAlignment: Text.AlignHCenter; wrapMode: Text.WordWrap
            text: root.call && root.call.input ? (root.call.input.detail || "") : ""
            color: P.muted; font.family: P.body; font.pixelSize: 15
        }
        Item { width: 1; height: 16 }
        PillButton {
            visible: root.call && root.call.input && root.call.input.url
            tone: "soft"
            anchors.horizontalCenter: parent.horizontalCenter
            text: qsTr("Open the page")
            onClicked: Qt.openUrlExternally(root.call.input.url)
        }
        Item { width: 1; height: 26 }
        Row {
            spacing: 40
            anchors.horizontalCenter: parent.horizontalCenter
            Column {
                spacing: 8
                Rectangle {
                    width: 68; height: 68; radius: 34; color: P.coral
                    anchors.horizontalCenter: parent.horizontalCenter
                    Text { anchors.centerIn: parent; text: "✕"; color: P.ink; font.pixelSize: 24; font.bold: true }
                    TapHandler { onTapped: root.answered(false) }
                    HoverHandler { cursorShape: Qt.PointingHandCursor }
                }
                Text { text: qsTr("Later"); color: P.muted; font.family: P.body; font.pixelSize: 13; anchors.horizontalCenter: parent.horizontalCenter }
            }
            Column {
                spacing: 8
                Rectangle {
                    width: 68; height: 68; radius: 34; color: P.mint
                    anchors.horizontalCenter: parent.horizontalCenter
                    Text { anchors.centerIn: parent; text: "✓"; color: P.ink; font.pixelSize: 26; font.bold: true }
                    TapHandler { onTapped: root.answered(true) }
                    HoverHandler { cursorShape: Qt.PointingHandCursor }
                    SequentialAnimation on scale {
                        running: root.visible
                        loops: Animation.Infinite
                        NumberAnimation { to: 1.08; duration: 600; easing.type: Easing.InOutSine }
                        NumberAnimation { to: 1; duration: 600; easing.type: Easing.InOutSine }
                    }
                }
                Text { text: qsTr("I've done it"); color: P.muted; font.family: P.body; font.pixelSize: 13; anchors.horizontalCenter: parent.horizontalCenter }
            }
        }
    }
}
