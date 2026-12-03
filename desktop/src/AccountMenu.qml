import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Popup {
    id: menu

    signal modelsRequested()
    signal shortcutsRequested()
    signal foldersRequested()

    width: 252
    padding: 6
    focus: true
    closePolicy: Popup.CloseOnEscape | Popup.CloseOnPressOutsideParent

    enter: Transition {
        ParallelAnimation {
            NumberAnimation { property: "opacity"; from: 0; to: 1; duration: 160 }
            NumberAnimation { property: "scale"; from: 0.94; to: 1; duration: 260; easing.type: Easing.OutBack; easing.overshoot: 1.4 }
        }
    }
    exit: Transition {
        ParallelAnimation {
            NumberAnimation { property: "opacity"; to: 0; duration: 120 }
            NumberAnimation { property: "scale"; to: 0.96; duration: 120 }
        }
    }
    transformOrigin: Popup.Bottom

    background: Rectangle {
        color: P.surface2
        radius: 18
        border.color: P.line
    }

    contentItem: Column {
        spacing: 2

        Item {
            width: parent.width; height: 58
            Rectangle {
                x: 10; width: 38; height: 38; radius: 19; color: P.surface3
                anchors.verticalCenter: parent.verticalCenter
                Text { anchors.centerIn: parent; text: (session.name || session.email || "?").charAt(0).toUpperCase(); color: P.fg; font.family: P.display; font.pixelSize: 16; font.weight: Font.Bold }
            }
            Column {
                x: 58; width: parent.width - 66
                anchors.verticalCenter: parent.verticalCenter
                Text { text: session.name || qsTr("You"); color: P.fg; font.family: P.body; font.pixelSize: 14; font.weight: Font.DemiBold; elide: Text.ElideRight; width: parent.width }
                Text { text: session.email; color: P.muted; font.family: P.body; font.pixelSize: 12; elide: Text.ElideRight; width: parent.width }
            }
        }
        Rectangle { width: parent.width; height: 1; color: P.line }
        Item { width: 1; height: 2 }
        MenuRow { iconName: "models"; text: qsTr("Models"); hint: "Ctrl ,"; onClicked: { menu.close(); menu.modelsRequested() } }
        MenuRow { iconName: "folder"; text: qsTr("Your folders"); hint: files.folders.length ? String(files.folders.length) : ""; onClicked: { menu.close(); menu.foldersRequested() } }
        MenuRow { iconName: "keyboard"; text: qsTr("Keyboard shortcuts"); hint: "?"; onClicked: { menu.close(); menu.shortcutsRequested() } }
        Item { width: 1; height: 2 }
        Rectangle { width: parent.width; height: 1; color: P.line }
        Item { width: 1; height: 2 }
        MenuRow { iconName: "logout"; text: qsTr("Log out"); tint: P.coral; onClicked: { menu.close(); session.signOut() } }
    }
}
