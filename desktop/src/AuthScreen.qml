import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Rectangle {
    id: root
    color: glass ? P.glassBg : P.bg

    property bool signup: false
    property int shakes: 0

    Aurora { anchors.fill: parent }

    Repeater {
        model: [["coral", "pill", 0.09, 0.16, 74], ["sun", "arch", 0.86, 0.12, 64], ["mint", "squircle", 0.06, 0.7, 66],
                ["sky", "circle", 0.9, 0.64, 78], ["grape", "egg", 0.2, 0.88, 52], ["pink", "tilt", 0.78, 0.88, 56]]
        HugzMascot {
            hugColor: modelData[0]
            shape: modelData[1]
            size: modelData[4]
            x: root.width * modelData[2] - width / 2
            y: root.height * modelData[3] - height / 2 + floatY
            mood: face.mood
            property real floatY: 0
            SequentialAnimation on floatY {
                loops: Animation.Infinite
                NumberAnimation { to: -12; duration: 2400 + index * 300; easing.type: Easing.InOutSine }
                NumberAnimation { to: 0; duration: 2400 + index * 300; easing.type: Easing.InOutSine }
            }
            visible: root.width > 760
        }
    }

    Flickable {
        anchors.fill: parent
        contentHeight: Math.max(height, card.implicitHeight + 80)
        boundsBehavior: Flickable.StopAtBounds

        Column {
            id: card
            width: Math.min(420, root.width - 40)
            anchors.horizontalCenter: parent.horizontalCenter
            y: Math.max(40, (parent.height - implicitHeight) / 2)
            spacing: 0

            Text {
                text: "hugz"
                font.family: P.display; font.pixelSize: 24; font.weight: Font.ExtraBold
                color: P.fg
                anchors.horizontalCenter: parent.horizontalCenter
            }
            Item { width: 1; height: 26 }
            Item {
                width: 112; height: 112
                anchors.horizontalCenter: parent.horizontalCenter
                HugzMascot {
                    id: face
                    logo: true
                    size: 112
                    mood: session.busy && false ? "happy" : (password.activeFocus && !showPassword.checked ? "shut" : "idle")
                    SequentialAnimation on x {
                        id: shake
                        running: false
                        NumberAnimation { to: -10; duration: 90 }
                        NumberAnimation { to: 9; duration: 90 }
                        NumberAnimation { to: -6; duration: 90 }
                        NumberAnimation { to: 4; duration: 90 }
                        NumberAnimation { to: 0; duration: 90 }
                    }
                }
            }
            Item { width: 1; height: 20 }
            Text {
                text: session.notice ? qsTr("Check your inbox") : root.signup ? qsTr("Meet your Hugz") : qsTr("Welcome back")
                font.family: P.display; font.pixelSize: 38; font.weight: Font.ExtraBold; font.letterSpacing: -1
                color: P.fg
                anchors.horizontalCenter: parent.horizontalCenter
            }
            Item { width: 1; height: 10 }
            Text {
                width: Math.min(340, parent.width)
                horizontalAlignment: Text.AlignHCenter
                wrapMode: Text.WordWrap
                text: session.notice ? session.notice : root.signup ? qsTr("Make an account and hand your first errand to Hugz.") : qsTr("Your Hugz missed you. Log in to see what they did.")
                font.family: P.body; font.pixelSize: 15
                color: P.muted
                anchors.horizontalCenter: parent.horizontalCenter
            }
            Item { width: 1; height: 30 }

            Rectangle {
                width: parent.width
                height: form.implicitHeight + 44
                radius: 28
                color: Qt.rgba(0.05, 0.05, 0.06, 0.85)
                border.color: P.line
                visible: !session.notice

                Column {
                    id: form
                    x: 22; y: 22
                    width: parent.width - 44
                    spacing: 12

                    Field {
                        id: name
                        width: parent.width
                        visible: root.signup
                        placeholderText: qsTr("Your first name")
                    }
                    Field {
                        id: email
                        width: parent.width
                        placeholderText: qsTr("Email")
                        inputMethodHints: Qt.ImhEmailCharactersOnly
                        focus: true
                        onAccepted: password.forceActiveFocus()
                    }
                    Field {
                        id: password
                        width: parent.width
                        placeholderText: root.signup ? qsTr("Password, at least 8 characters") : qsTr("Password")
                        echoMode: showPassword.checked ? TextInput.Normal : TextInput.Password
                        rightPadding: 76
                        onAccepted: submit()
                        Button {
                            id: showPassword
                            checkable: true
                            text: checked ? qsTr("Hide") : qsTr("Show")
                            anchors.right: parent.right
                            anchors.rightMargin: 8
                            anchors.verticalCenter: parent.verticalCenter
                            focusPolicy: Qt.NoFocus
                            font.family: P.body; font.pixelSize: 13
                            contentItem: Text { text: showPassword.text; font: showPassword.font; color: P.muted; horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter }
                            background: Rectangle { radius: height / 2; implicitWidth: 56; implicitHeight: 34; color: showPassword.hovered ? P.surface3 : "transparent" }
                        }
                    }
                    Text {
                        width: parent.width
                        wrapMode: Text.WordWrap
                        text: session.error
                        color: P.coral
                        font.family: P.body; font.pixelSize: 14
                        visible: text.length > 0
                        onTextChanged: if (text.length) shake.restart()
                    }
                    PillButton {
                        width: parent.width
                        height: 52
                        text: session.busy ? (root.signup ? qsTr("Creating your account") : qsTr("Logging in")) : (root.signup ? qsTr("Create account") : qsTr("Log in"))
                        loading: session.busy
                        enabled: !session.busy
                        onClicked: submit()
                    }
                }
            }

            PillButton {
                visible: session.notice.length > 0
                tone: "ghost"
                text: qsTr("Back to log in")
                anchors.horizontalCenter: parent.horizontalCenter
                onClicked: { session.clearMessages(); root.signup = false }
            }

            Item { width: 1; height: 22 }
            Row {
                spacing: 6
                anchors.horizontalCenter: parent.horizontalCenter
                visible: !session.notice
                Text { text: root.signup ? qsTr("Already have an account?") : qsTr("New to Hugz?"); color: P.muted; font.family: P.body; font.pixelSize: 14 }
                Text {
                    text: root.signup ? qsTr("Log in") : qsTr("Create an account")
                    color: P.fg; font.family: P.body; font.pixelSize: 14; font.weight: Font.DemiBold
                    font.underline: switchArea.containsMouse
                    MouseArea { id: switchArea; anchors.fill: parent; hoverEnabled: true; cursorShape: Qt.PointingHandCursor; onClicked: { session.clearMessages(); root.signup = !root.signup } }
                }
            }
        }
    }

    function submit() {
        if (session.busy) return
        if (root.signup) session.signUp(name.text, email.text, password.text)
        else session.signIn(email.text, password.text)
    }
}
