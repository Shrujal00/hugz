import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Rectangle {
    id: root
    color: glass ? P.glassBg : P.bg

    property var professions: []
    property string step: "hello"
    property string name: session.name
    property string about: ""
    property string tone: tones[0]
    readonly property var tones: [qsTr("Short and simple"), qsTr("Warm and friendly"), qsTr("Formal")]
    property string professionId: ""
    property string other: ""
    property var kept: []
    property bool done: false
    property string error: ""
    readonly property var steps: ["hello", "name", "profession", "team"]
    readonly property var profession: professions.find(p => p.id === professionId) || null
    signal finished(var agents)

    function go(s) { error = ""; step = s }
    function pick(id) {
        professionId = id
        const p = professions.find(x => x.id === id)
        kept = p ? p.team.map(h => h.name) : []
    }
    function toggle(n) {
        const i = kept.indexOf(n)
        const next = kept.slice()
        if (i >= 0) next.splice(i, 1); else next.push(n)
        kept = next
    }
    function choose(id) {
        pick(id)
        advance.start()
    }
    Timer { id: advance; interval: 260; onTriggered: root.go("team") }

    function finish(skip, chosen) {
        go("creating")
        done = false
        api.call("POST", "/api/onboarding", {
            name: name.trim() || "Friend",
            profession: skip ? null : chosen !== undefined ? chosen : professionId,
            about: [qsTr("Writing style: %1.").arg(tone.toLowerCase()), about.trim()].filter(x => x).join(" "),
            team: skip ? [] : kept
        }, (status, data) => {
            if (status !== 200) { error = (data && data.error) || qsTr("Couldn't set up your team. Try again."); step = skip ? "hello" : profession ? "team" : "profession"; return }
            done = true
            doneTimer.agents = data.agents || []
            doneTimer.start()
        })
    }
    Timer { id: doneTimer; property var agents: []; interval: 2600; onTriggered: root.finished(agents) }

    Aurora { anchors.fill: parent }

    Item {
        id: top
        width: parent.width; height: 72
        Row {
            x: 24; spacing: 10; anchors.verticalCenter: parent.verticalCenter
            HugzMascot { logo: true; size: 28; anchors.verticalCenter: parent.verticalCenter }
            Text { text: "hugz"; color: P.fg; font.family: P.display; font.pixelSize: 20; font.weight: Font.ExtraBold; anchors.verticalCenter: parent.verticalCenter }
        }
        Row {
            anchors.centerIn: parent
            spacing: 6
            Repeater {
                model: root.steps
                Rectangle {
                    readonly property int current: root.step === "creating" ? root.steps.length : root.steps.indexOf(root.step)
                    height: 6; radius: 3
                    width: index === current ? 40 : 24
                    color: index < current ? Qt.alpha(P.fg, 0.6) : index === current ? P.fg : P.surface3
                    Behavior on width { NumberAnimation { duration: 400; easing.type: Easing.OutCubic } }
                    Behavior on color { ColorAnimation { duration: 400 } }
                }
            }
        }
        PillButton {
            visible: root.step !== "creating"
            tone: "ghost"; implicitHeight: 34; font.pixelSize: 13
            text: qsTr("Set up later")
            anchors.right: parent.right; anchors.rightMargin: 20; anchors.verticalCenter: parent.verticalCenter
            onClicked: root.finish(true)
        }
    }

    Flickable {
        anchors.top: top.bottom
        anchors.bottom: parent.bottom
        width: parent.width
        contentHeight: Math.max(height, stage.height + 60)
        boundsBehavior: Flickable.StopAtBounds
        clip: true

        Loader {
            id: stage
            width: Math.min(880, root.width - 48)
            x: (root.width - width) / 2
            y: Math.max(20, (parent.height - height) / 2 - 20)
            sourceComponent: root.step === "hello" ? hello : root.step === "name" ? nameStep : root.step === "profession" ? professionStep : root.step === "team" ? teamStep : creating
            onLoaded: { item.opacity = 0; enter.restart() }
            ParallelAnimation {
                id: enter
                NumberAnimation { target: stage.item; property: "opacity"; from: 0; to: 1; duration: 450; easing.type: Easing.OutCubic }
                NumberAnimation { target: stage.item; property: "y"; from: 28; to: 0; duration: 620; easing.type: Easing.OutExpo }
            }
        }
    }

    Text {
        visible: root.error.length > 0
        anchors.bottom: parent.bottom; anchors.bottomMargin: 28
        width: parent.width; horizontalAlignment: Text.AlignHCenter
        text: root.error; color: P.coral; font.family: P.body; font.pixelSize: 14
    }

    Component {
        id: hello
        Column {
            width: stage.width
            spacing: 0
            Item {
                width: 260; height: 260
                anchors.horizontalCenter: parent.horizontalCenter
                Repeater {
                    model: [["coral", "pill"], ["sun", "arch"], ["mint", "squircle"], ["sky", "circle"], ["grape", "egg"], ["pink", "tilt"]]
                    HugzMascot {
                        id: orbiter
                        readonly property real a: index / 6 * Math.PI * 2 - Math.PI / 2
                        hugColor: modelData[0]; shape: modelData[1]; size: 44
                        x: 130 + Math.cos(a) * 112 - 22
                        y: 130 + Math.sin(a) * 112 - 22 + floatY
                        property real floatY: 0
                        opacity: 0
                        SequentialAnimation on opacity { PauseAnimation { duration: 300 + index * 90 } NumberAnimation { to: 1; duration: 300 } }
                        SequentialAnimation on floatY {
                            loops: Animation.Infinite
                            PauseAnimation { duration: index * 200 }
                            NumberAnimation { to: -10; duration: 1800; easing.type: Easing.InOutSine }
                            NumberAnimation { to: 0; duration: 1800; easing.type: Easing.InOutSine }
                        }
                    }
                }
                HugzMascot {
                    anchors.centerIn: parent
                    logo: true; size: 120
                    mood: typed.finished ? "happy" : "idle"
                    scale: 0
                    NumberAnimation on scale { from: 0; to: 1; duration: 900; easing.type: Easing.OutBack; easing.overshoot: 2 }
                }
            }
            Item { width: 1; height: 30 }
            Text {
                id: typed
                property string full: qsTr("Hi! I'm Hugz.")
                property int count: 0
                readonly property bool finished: count >= full.length && sub.count >= sub.full.length
                width: parent.width; horizontalAlignment: Text.AlignHCenter
                text: full.slice(0, count)
                color: P.fg; font.family: P.display; font.pixelSize: 50; font.weight: Font.ExtraBold
                Timer { running: typed.count < typed.full.length; interval: 70; repeat: true; onTriggered: typed.count++ }
            }
            Item { width: 1; height: 12 }
            Text {
                id: sub
                property string full: qsTr("I'll put together a little team that takes care of your errands.")
                property int count: 0
                width: parent.width; horizontalAlignment: Text.AlignHCenter; wrapMode: Text.WordWrap
                text: full.slice(0, count)
                color: P.muted; font.family: P.body; font.pixelSize: 19
                Timer { running: typed.count >= typed.full.length && sub.count < sub.full.length; interval: 24; repeat: true; onTriggered: sub.count++ }
            }
            Item { width: 1; height: 34 }
            PillButton {
                anchors.horizontalCenter: parent.horizontalCenter
                text: qsTr("Let's go")
                opacity: typed.finished ? 1 : 0
                enabled: typed.finished
                Behavior on opacity { NumberAnimation { duration: 400 } }
                onClicked: root.go("name")
            }
        }
    }

    Component {
        id: nameStep
        Column {
            width: stage.width
            spacing: 0
            HugzMascot { logo: true; size: 84; anchors.horizontalCenter: parent.horizontalCenter }
            Item { width: 1; height: 22 }
            Text { width: parent.width; horizontalAlignment: Text.AlignHCenter; text: qsTr("What should I call you?"); color: P.fg; font.family: P.display; font.pixelSize: 42; font.weight: Font.ExtraBold }
            Item { width: 1; height: 26 }
            TextField {
                id: nameInput
                width: Math.min(520, parent.width); anchors.horizontalCenter: parent.horizontalCenter
                horizontalAlignment: TextInput.AlignHCenter
                text: root.name
                maximumLength: 40
                placeholderText: qsTr("Your first name")
                placeholderTextColor: P.faint
                color: P.fg; font.family: P.display; font.pixelSize: 34; font.weight: Font.Bold
                background: Rectangle { anchors.bottom: parent.bottom; width: parent.width; height: 2; color: nameInput.activeFocus ? Qt.alpha(P.fg, 0.7) : P.line }
                onTextChanged: root.name = text
                onAccepted: if (text.trim()) root.go("profession")
                Component.onCompleted: forceActiveFocus()
            }
            Item { width: 1; height: 26 }
            Text { width: parent.width; horizontalAlignment: Text.AlignHCenter; text: qsTr("How should I write for you?"); color: P.muted; font.family: P.body; font.pixelSize: 13 }
            Item { width: 1; height: 12 }
            Row {
                spacing: 8; anchors.horizontalCenter: parent.horizontalCenter
                Repeater {
                    model: root.tones
                    Chip { text: modelData; on: root.tone === modelData; onTapped: root.tone = modelData }
                }
            }
            Item { width: 1; height: 16 }
            Text {
                id: addMore
                property bool open: root.about.length > 0
                visible: !open
                anchors.horizontalCenter: parent.horizontalCenter
                text: qsTr("+ Add something else"); color: moreHov.hovered ? P.fg : P.muted; font.family: P.body; font.pixelSize: 13
                HoverHandler { id: moreHov; cursorShape: Qt.PointingHandCursor }
                TapHandler { onTapped: { addMore.open = true; aboutArea.forceActiveFocus() } }
            }
            Rectangle {
                visible: addMore.open
                width: Math.min(520, parent.width); height: 64; radius: 16
                anchors.horizontalCenter: parent.horizontalCenter
                color: Qt.rgba(0, 0, 0, 0.4); border.width: 1.5; border.color: aboutArea.activeFocus ? Qt.alpha(P.fg, 0.6) : P.line
                TextArea {
                    id: aboutArea
                    anchors.fill: parent; anchors.margins: 4
                    text: root.about
                    wrapMode: TextEdit.Wrap
                    placeholderText: qsTr("Anything else? For example: I live in Pune.")
                    placeholderTextColor: P.faint
                    color: P.fg; font.family: P.body; font.pixelSize: 15
                    background: null
                    onTextChanged: root.about = text
                }
            }
            Item { width: 1; height: 34 }
            Row {
                spacing: 10; anchors.horizontalCenter: parent.horizontalCenter
                PillButton { tone: "ghost"; text: qsTr("Back"); onClicked: root.go("hello") }
                PillButton { text: qsTr("Continue"); enabled: root.name.trim().length > 0; onClicked: root.go("profession") }
            }
        }
    }

    Component {
        id: professionStep
        Column {
            width: stage.width
            spacing: 0
            Text { width: parent.width; horizontalAlignment: Text.AlignHCenter; wrapMode: Text.WordWrap; text: qsTr("What do you do, %1?").arg(root.name.trim() || qsTr("friend")); color: P.fg; font.family: P.display; font.pixelSize: 42; font.weight: Font.ExtraBold }
            Item { width: 1; height: 10 }
            Text { width: parent.width; horizontalAlignment: Text.AlignHCenter; text: qsTr("Pick one. I'll set up a team for it."); color: P.muted; font.family: P.body; font.pixelSize: 16 }
            Item { width: 1; height: 34 }
            Column {
                id: pills
                spacing: 12
                anchors.horizontalCenter: parent.horizontalCenter
                readonly property int perRow: stage.width > 700 ? 4 : 2
                readonly property var rows: {
                    const all = root.professions.concat(["other"])
                    const out = []
                    for (let i = 0; i < all.length; i += perRow) out.push(all.slice(i, i + perRow))
                    return out
                }
                Repeater {
                    model: pills.rows
                    Row {
                        spacing: 12
                        anchors.horizontalCenter: parent.horizontalCenter
                        Repeater {
                            model: modelData.filter(x => x !== "other")
                            Rectangle {
                                readonly property bool on: root.professionId === modelData.id
                                width: pillRow.implicitWidth + 36; height: 56; radius: 28
                                color: on ? "#f2f2f3" : pillHov.hovered ? P.surface2 : Qt.alpha(P.surface, 0.8)
                                border.color: on ? "transparent" : P.line
                                scale: pillTap.pressed ? 0.96 : 1
                                Behavior on color { ColorAnimation { duration: 180 } }
                                Behavior on scale { NumberAnimation { duration: 120 } }
                                Row {
                                    id: pillRow
                                    x: 10; anchors.verticalCenter: parent.verticalCenter; spacing: 12
                                    HugzMascot { hugColor: modelData.team[0].color; shape: modelData.team[0].shape; size: 36; anchors.verticalCenter: parent.verticalCenter }
                                    Text { text: modelData.label; color: parent.parent.on ? P.ink : P.fg; font.family: P.body; font.pixelSize: 16; font.weight: Font.Medium; anchors.verticalCenter: parent.verticalCenter }
                                }
                                HoverHandler { id: pillHov; cursorShape: Qt.PointingHandCursor }
                                TapHandler { id: pillTap; onTapped: root.choose(modelData.id) }
                            }
                        }
                        Loader {
                            active: modelData.indexOf("other") >= 0
                            visible: active
                            sourceComponent: otherPillComponent
                        }
                    }
                }
            }
            Item { width: 1; height: 34 }
            PillButton { anchors.horizontalCenter: parent.horizontalCenter; tone: "ghost"; text: qsTr("Back"); onClicked: root.go("name") }
        }
    }

    Component {
        id: otherPillComponent
        Rectangle {
            id: otherPill
            property bool open: false
            width: open ? 300 : otherLabel.implicitWidth + 48; height: 56; radius: 28
            color: open ? P.surface2 : "transparent"
            border.color: open ? Qt.alpha(P.fg, 0.5) : P.line
            Behavior on width { NumberAnimation { duration: 220; easing.type: Easing.OutCubic } }
            Text { id: otherLabel; visible: !otherPill.open; anchors.centerIn: parent; text: qsTr("Something else"); color: otherHov.hovered ? P.fg : P.muted; font.family: P.body; font.pixelSize: 16 }
            HoverHandler { id: otherHov; enabled: !otherPill.open; cursorShape: Qt.PointingHandCursor }
            TapHandler { enabled: !otherPill.open; onTapped: { otherPill.open = true; otherInput.forceActiveFocus() } }
            TextField {
                id: otherInput
                visible: otherPill.open
                anchors.left: parent.left; anchors.leftMargin: 18; anchors.right: otherGo.left; anchors.verticalCenter: parent.verticalCenter
                maximumLength: 40
                placeholderText: qsTr("What do you do?"); placeholderTextColor: P.faint
                color: P.fg; font.family: P.body; font.pixelSize: 16
                background: null
                onAccepted: if (text.trim()) { root.pick("other"); root.finish(false, text.trim()) }
            }
            Rectangle {
                id: otherGo
                visible: otherPill.open
                width: 40; height: 40; radius: 20
                anchors.right: parent.right; anchors.rightMargin: 8; anchors.verticalCenter: parent.verticalCenter
                color: "#f2f2f3"; opacity: otherInput.text.trim() ? 1 : 0.3
                Icon { anchors.centerIn: parent; name: "send"; size: 16; color: P.ink }
                TapHandler { onTapped: otherInput.accepted() }
            }
        }
    }

    Component {
        id: teamStep
        Column {
            width: stage.width
            spacing: 0
            Text { width: parent.width; horizontalAlignment: Text.AlignHCenter; text: qsTr("Meet your team"); color: P.fg; font.family: P.display; font.pixelSize: 42; font.weight: Font.ExtraBold }
            Item { width: 1; height: 10 }
            Text { width: parent.width; horizontalAlignment: Text.AlignHCenter; text: qsTr("Your %1 starter team. Keep the ones you want.").arg(root.profession ? root.profession.label.toLowerCase() : ""); color: P.muted; font.family: P.body; font.pixelSize: 16 }
            Item { width: 1; height: 28 }
            Grid {
                id: teamGrid
                columns: 2; spacing: 12; width: parent.width
                readonly property real cell: (width - spacing) / 2
                Repeater {
                    model: root.profession ? root.profession.team : []
                    Rectangle {
                        id: card
                        readonly property bool on: root.kept.indexOf(modelData.name) >= 0
                        width: teamGrid.cell; height: 118; radius: 24
                        color: on ? P.surface2 : Qt.alpha(P.surface, 0.5)
                        border.color: on ? Qt.alpha(P.hugColor(modelData.color), 0.35) : P.line
                        opacity: on ? 1 : 0.55
                        Behavior on opacity { NumberAnimation { duration: 200 } }
                        transform: Translate { id: drop; y: -60 }
                        Component.onCompleted: dropIn.start()
                        SequentialAnimation {
                            id: dropIn
                            PauseAnimation { duration: 120 + index * 120 }
                            NumberAnimation { target: drop; property: "y"; to: 0; duration: 700; easing.type: Easing.OutBounce }
                        }
                        HugzMascot { x: 18; y: 20; hugColor: modelData.color; shape: modelData.shape; size: 52 }
                        Column {
                            x: 86; y: 18; width: parent.width - 86 - 52; spacing: 3
                            Text { text: modelData.name; color: P.fg; font.family: P.body; font.pixelSize: 17; font.weight: Font.DemiBold }
                            Text { width: parent.width; wrapMode: Text.WordWrap; maximumLineCount: 2; elide: Text.ElideRight; text: modelData.blurb; color: P.muted; font.family: P.body; font.pixelSize: 14 }
                            Rectangle {
                                visible: !!modelData.schedule
                                height: 22; width: sched.implicitWidth + 18; radius: 11; color: P.surface3
                                Text { id: sched; anchors.centerIn: parent; text: modelData.schedule || ""; color: P.muted; font.family: P.mono; font.pixelSize: 11 }
                            }
                        }
                        Rectangle {
                            anchors.right: parent.right; anchors.rightMargin: 18; y: 22
                            width: 24; height: 24; radius: 12
                            color: card.on ? P.mint : "transparent"; border.color: card.on ? P.mint : P.line
                            Icon { anchors.centerIn: parent; name: "check"; size: 14; stroke: 2.6; color: P.ink; visible: card.on }
                        }
                        HoverHandler { cursorShape: Qt.PointingHandCursor }
                        TapHandler { onTapped: root.toggle(modelData.name) }
                    }
                }
            }
            Item { width: 1; height: 30 }
            Row {
                spacing: 10; anchors.horizontalCenter: parent.horizontalCenter
                PillButton { tone: "ghost"; text: qsTr("Back"); onClicked: root.go("profession") }
                PillButton { enabled: root.kept.length > 0; text: root.kept.length ? qsTr("Create my team (%1)").arg(root.kept.length) : qsTr("Pick at least one"); onClicked: root.finish(false) }
            }
        }
    }

    Component {
        id: creating
        Column {
            width: stage.width
            spacing: 0
            readonly property var team: root.profession ? root.profession.team.filter(h => root.kept.indexOf(h.name) >= 0) : []
            Row {
                spacing: 16
                anchors.horizontalCenter: parent.horizontalCenter
                Repeater {
                    model: parent.parent.team.length ? parent.parent.team : [null]
                    HugzMascot {
                        id: crewMate
                        logo: modelData === null
                        hugColor: modelData ? modelData.color : "mint"
                        shape: modelData ? modelData.shape : "circle"
                        size: modelData ? 68 : 96
                        mood: root.done ? "happy" : "idle"
                        transform: Translate { id: hop; y: 0 }
                        SequentialAnimation {
                            running: true
                            loops: Animation.Infinite
                            PauseAnimation { duration: index * 120 }
                            NumberAnimation { target: hop; property: "y"; to: root.done ? -22 : -8; duration: 300; easing.type: Easing.OutQuad }
                            NumberAnimation { target: hop; property: "y"; to: 0; duration: 420; easing.type: Easing.OutBounce }
                            PauseAnimation { duration: 400 }
                        }
                    }
                }
            }
            Item { width: 1; height: 40 }
            Text {
                width: parent.width; horizontalAlignment: Text.AlignHCenter
                text: root.done ? (parent.team.length ? qsTr("Your team is ready") : qsTr("You're all set, %1").arg(root.name.trim() || qsTr("friend"))) : (parent.team.length ? qsTr("Setting up %1 Hugz…").arg(parent.team.length) : qsTr("Getting things ready…"))
                color: P.fg; font.family: P.display; font.pixelSize: 42; font.weight: Font.ExtraBold
            }
            Item { width: 1; height: 10 }
            Text { width: parent.width; horizontalAlignment: Text.AlignHCenter; text: root.done ? qsTr("Say hi to each one, or tell them their first errand.") : qsTr("Giving everyone a job and a schedule."); color: P.muted; font.family: P.body; font.pixelSize: 16 }
        }
    }
}
