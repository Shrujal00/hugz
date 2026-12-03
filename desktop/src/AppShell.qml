import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Rectangle {
    id: shell
    color: glass ? "transparent" : P.bg

    property var agents: []
    property var fileWork: ({})
    property var groups: []
    property var models: null
    property string selected: "home"
    property string loadError: ""
    readonly property var currentAgent: agents.find(a => a.id === selected) || null
    readonly property var currentGroup: selected.startsWith("group:") ? (groups.find(g => "group:" + g.id === selected) || null) : null
    readonly property bool textFocused: Window.activeFocusItem !== null && Window.activeFocusItem.hasOwnProperty("cursorPosition")
    readonly property bool noProvider: models !== null && !models.providers.some(p => p.ready)

    function refreshAgents(done) {
        api.call("GET", "/api/agents", null, (status, data) => {
            if (status === 401) { session.signOut(); return }
            if (status !== 200) { shell.loadError = (data && data.error) || qsTr("Hugz can't reach its servers right now."); return }
            shell.loadError = ""
            shell.agents = data.agents
            if (done) done()
        })
    }
    function refreshGroups() {
        api.call("GET", "/api/groups", null, (status, data) => { if (status === 200) shell.groups = data.groups })
    }
    function refreshModels() {
        api.call("GET", "/api/models", null, (status, data) => { if (status === 200) shell.models = data })
    }
    function select(id) { shell.selected = id }

    property var onboarding: null

    function finishOnboarding(created) {
        const first = created.length ? created[0].id : "home"
        refreshAgents(() => { shell.select(first); shell.onboarding = null })
    }

    Component.onCompleted: {
        refreshAgents(); refreshGroups(); refreshModels()
        api.call("GET", "/api/profile", null, (status, data) => {
            if (status === 200 && (!data.profile || !data.profile.onboardedAt)) shell.onboarding = data
        })
    }

    Rectangle {
        id: sidebar
        visible: shell.onboarding === null
        width: 280
        height: parent.height
        color: glass ? P.glassSide : "#060607"

        Rectangle { anchors.right: parent.right; width: 1; height: parent.height; color: P.line }

        Item {
            id: brand
            width: parent.width; height: 70
            HugzMascot { logo: true; size: 30; x: 20; anchors.verticalCenter: parent.verticalCenter }
            Text { text: "hugz"; x: 60; anchors.verticalCenter: parent.verticalCenter; font.family: P.display; font.pixelSize: 22; font.weight: Font.ExtraBold; color: P.fg }
            Rectangle {
                id: plus
                width: 36; height: 36; radius: 18
                anchors.right: parent.right; anchors.rightMargin: 18
                anchors.verticalCenter: parent.verticalCenter
                color: newMenu.visible ? P.surface3 : plusHover.hovered ? P.surface3 : P.surface2
                rotation: newMenu.visible ? 45 : 0
                Behavior on rotation { NumberAnimation { duration: 200; easing.type: Easing.OutBack } }
                Icon { anchors.centerIn: parent; name: "plus"; size: 18; color: P.fg }
                HoverHandler { id: plusHover; cursorShape: Qt.PointingHandCursor }
                TapHandler { onTapped: newMenu.open() }
                ToolTip.visible: plusHover.hovered && !newMenu.visible
                ToolTip.text: qsTr("New Hugz (Ctrl+N)")
                ToolTip.delay: 600

                Menu {
                    id: newMenu
                    y: parent.height + 8
                    x: parent.width - width
                    padding: 6
                    background: Rectangle { implicitWidth: 220; color: P.surface2; radius: 16; border.color: P.line }
                    MenuItem {
                        text: qsTr("New Hugz")
                        onTriggered: newHugz.openFor(null)
                        contentItem: Row { spacing: 10; HugzMascot { hugColor: "mint"; shape: "squircle"; size: 22; alive: false } Text { text: qsTr("New Hugz"); color: P.fg; font.family: P.body; font.pixelSize: 14; anchors.verticalCenter: parent.verticalCenter } }
                        background: Rectangle { radius: 10; color: parent.highlighted ? P.surface3 : "transparent"; implicitHeight: 40 }
                    }
                    MenuItem {
                        text: qsTr("New group")
                        onTriggered: groupSheet.openFor(null)
                        contentItem: Row { spacing: 10; Rectangle { width: 22; height: 22; radius: 6; color: P.surface3; Icon { anchors.centerIn: parent; name: "hash"; size: 14; color: P.muted } } Text { text: qsTr("New group"); color: P.fg; font.family: P.body; font.pixelSize: 14; anchors.verticalCenter: parent.verticalCenter } }
                        background: Rectangle { radius: 10; color: parent.highlighted ? P.surface3 : "transparent"; implicitHeight: 40 }
                    }
                }
            }
        }

        Flickable {
            id: list
            anchors.top: brand.bottom
            anchors.bottom: footer.top
            width: parent.width
            contentHeight: rows.implicitHeight + 12
            clip: true
            boundsBehavior: Flickable.StopAtBounds

            Column {
                id: rows
                x: 12
                width: parent.width - 24
                spacing: 2

                SidebarRow {
                    title: "Hugz"; subtitle: qsTr("Set up a new Hugz")
                    active: shell.selected === "home"
                    onClicked: shell.select("home")
                    HugzMascot { logo: true; size: 34 }
                }
                SectionLabel { text: qsTr("Your Hugz") }
                Repeater {
                    model: shell.agents
                    SidebarRow {
                        readonly property var work: shell.fileWork[modelData.id]
                        title: modelData.name
                        subtitle: work && work.active ? qsTr("Working in your files · %1").arg(work.files.length) : work && work.files.length ? qsTr("Touched %1").arg(work.files.slice(0, 2).map(f => f.label.split("/").pop()).join(", ")) : modelData.job ? (modelData.schedule || modelData.job) : qsTr("New — tell it its job")
                        active: shell.selected === modelData.id
                        onClicked: shell.select(modelData.id)
                        HugzMascot { hugColor: modelData.color; shape: modelData.shape; size: 34 }
                    }
                }
                Rectangle {
                    visible: shell.agents.length === 0
                    width: parent.width; height: 62; radius: 12
                    color: "transparent"; border.color: P.line
                    Text { anchors.fill: parent; anchors.margins: 12; wrapMode: Text.WordWrap; text: qsTr("No Hugz yet. Make one with +, or describe a job to Hugz."); color: P.faint; font.family: P.body; font.pixelSize: 13 }
                    TapHandler { onTapped: newHugz.openFor(null) }
                }
                SectionLabel { text: qsTr("Groups"); visible: shell.groups.length > 0 || shell.agents.length > 1 }
                Repeater {
                    model: shell.groups
                    SidebarRow {
                        id: groupRow
                        readonly property var people: shell.agents.filter(a => modelData.memberIds.indexOf(a.id) >= 0)
                        title: "# " + modelData.name
                        subtitle: people.map(p => p.name).join(", ")
                        active: shell.selected === "group:" + modelData.id
                        onClicked: shell.select("group:" + modelData.id)
                        Item {
                            anchors.fill: parent
                            Repeater {
                                model: groupRow.people.slice(0, 3)
                                HugzMascot { hugColor: modelData.color; shape: modelData.shape; size: 20; alive: false; x: index * 7; y: index % 2 ? 11 : 2 }
                            }
                        }
                    }
                }
            }
        }

        Column {
            id: footer
            anchors.bottom: parent.bottom
            width: parent.width
            spacing: 0

            Rectangle {
                visible: shell.noProvider
                x: 16; width: parent.width - 32; height: providerCol.implicitHeight + 32
                radius: 16; color: P.surface; border.color: cardHover.hovered ? "#34343c" : P.line
                HoverHandler { id: cardHover; cursorShape: Qt.PointingHandCursor }
                TapHandler { onTapped: modelsSheet.open() }
                Column {
                    id: providerCol
                    x: 16; y: 16; width: parent.width - 32; spacing: 6
                    Row { spacing: 6; Repeater { model: [P.coral, P.sun, P.mint]; Rectangle { width: 8; height: 8; radius: 4; color: modelData } } }
                    Text { text: qsTr("Connect a model"); color: P.fg; font.family: P.body; font.pixelSize: 14; font.weight: Font.DemiBold }
                    Text { width: parent.width; wrapMode: Text.WordWrap; text: qsTr("Your Hugz need an AI model to think. Add a key in a few seconds."); color: P.muted; font.family: P.body; font.pixelSize: 13 }
                    Text { text: qsTr("Open Models →"); color: P.mint; font.family: P.body; font.pixelSize: 13; font.weight: Font.DemiBold }
                }
            }
            Item { width: 1; height: shell.noProvider ? 12 : 0 }
            Rectangle { width: parent.width; height: 1; color: P.line }
            Item {
                width: parent.width; height: 68
                Rectangle {
                    id: account
                    x: 10; width: parent.width - 20; height: 52
                    anchors.verticalCenter: parent.verticalCenter
                    radius: 14
                    color: accountMenu.visible ? P.surface2 : accountHover.hovered ? P.surface : "transparent"
                    Behavior on color { ColorAnimation { duration: 120 } }
                    Rectangle {
                        x: 8; width: 36; height: 36; radius: 18; color: P.surface3
                        anchors.verticalCenter: parent.verticalCenter
                        Text { anchors.centerIn: parent; text: (session.name || session.email || "?").charAt(0).toUpperCase(); color: P.fg; font.family: P.display; font.pixelSize: 15; font.weight: Font.Bold }
                    }
                    Column {
                        x: 54; width: parent.width - 54 - 40
                        anchors.verticalCenter: parent.verticalCenter
                        Text { text: session.name || qsTr("You"); color: P.fg; font.family: P.body; font.pixelSize: 14; font.weight: Font.DemiBold; elide: Text.ElideRight; width: parent.width }
                        Text { text: session.email; color: P.muted; font.family: P.body; font.pixelSize: 12; elide: Text.ElideRight; width: parent.width }
                    }
                    Icon {
                        anchors.right: parent.right; anchors.rightMargin: 12
                        anchors.verticalCenter: parent.verticalCenter
                        name: "chevronUp"; size: 16; color: accountHover.hovered || accountMenu.visible ? P.fg : P.faint
                        rotation: accountMenu.visible ? 180 : 0
                        Behavior on rotation { NumberAnimation { duration: 220; easing.type: Easing.OutBack } }
                    }
                    HoverHandler { id: accountHover; cursorShape: Qt.PointingHandCursor }
                    TapHandler { onTapped: accountMenu.visible ? accountMenu.close() : accountMenu.open() }

                    AccountMenu {
                        id: accountMenu
                        x: 0
                        y: -height - 10
                        width: account.width
                        onModelsRequested: modelsSheet.open()
                        onShortcutsRequested: shortcutsSheet.open()
                        onFoldersRequested: foldersSheet.open()
                    }
                }
            }
        }
    }

    Item {
        id: content
        visible: shell.onboarding === null
        anchors.left: sidebar.right
        anchors.right: parent.right
        height: parent.height

        Text {
            visible: shell.loadError.length > 0
            anchors.centerIn: parent
            width: 360
            horizontalAlignment: Text.AlignHCenter
            wrapMode: Text.WordWrap
            text: shell.loadError
            color: P.muted; font.family: P.body; font.pixelSize: 15
        }

        Loader {
            anchors.fill: parent
            visible: shell.loadError.length === 0
            sourceComponent: shell.currentGroup ? groupView : chatView
            Component {
                id: chatView
                ChatView {
                    chatId: shell.currentAgent ? shell.currentAgent.id : "home"
                    agent: shell.currentAgent
                    models: shell.models
                    onAgentsChanged: shell.refreshAgents()
                    onFileWork: (id, active, list) => { const next = Object.assign({}, shell.fileWork); next[id] = { active: active, files: list }; shell.fileWork = next }
                    onEditRequested: newHugz.openFor(shell.currentAgent)
                    onDeleted: { shell.select("home"); shell.refreshAgents() }
                }
            }
            Component {
                id: groupView
                GroupView {
                    group: shell.currentGroup
                    agents: shell.agents
                    onEditRequested: groupSheet.openFor(shell.currentGroup)
                    onDeleted: { shell.select("home"); shell.refreshGroups() }
                }
            }
        }
    }

    NewHugzSheet {
        id: newHugz
        objectName: "newHugzSheet"
        onSaved: (agent, isNew) => shell.refreshAgents(() => { if (isNew) shell.select(agent.id) })
    }
    GroupSheet {
        id: groupSheet
        agents: shell.agents
        onSaved: (group, isNew) => { shell.refreshGroups(); shell.select("group:" + group.id) }
        onNewHugzRequested: { groupSheet.close(); newHugz.openFor(null) }
    }
    ShortcutsSheet { id: shortcutsSheet }
    FoldersSheet { id: foldersSheet }

    ModelsSheet {
        id: modelsSheet
        models: shell.models
        onModelsUpdated: info => shell.models = info
    }

    Loader {
        anchors.fill: parent
        active: shell.onboarding !== null
        z: 50
        sourceComponent: Onboarding {
            objectName: "onboarding"
            professions: shell.onboarding ? shell.onboarding.professions : []
            name: shell.onboarding && shell.onboarding.profile && shell.onboarding.profile.name ? shell.onboarding.profile.name : session.name
            onFinished: created => shell.finishOnboarding(created)
        }
    }

    Shortcut { sequence: "Ctrl+N"; context: Qt.ApplicationShortcut; onActivated: newHugz.openFor(null) }
    Shortcut { sequence: "Ctrl+G"; context: Qt.ApplicationShortcut; onActivated: groupSheet.openFor(null) }
    Shortcut { sequence: "Ctrl+,"; context: Qt.ApplicationShortcut; onActivated: modelsSheet.open() }
    Shortcut { sequence: "?"; context: Qt.WindowShortcut; enabled: !shell.textFocused; onActivated: shortcutsSheet.open() }
}
