import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Sheet {
    id: sheet
    sheetWidth: 640
    initialFocus: search

    property var models: null
    property string query: ""
    property string openId: ""
    signal modelsUpdated(var info)

    readonly property var featured: ["anthropic", "openai", "google", "openrouter", "xai", "deepseek", "mistral", "groq", "nous"]
    readonly property var sorted: {
        const list = (models ? models.providers : []).filter(p => !query || p.label.toLowerCase().indexOf(query.toLowerCase()) >= 0 || p.blurb.toLowerCase().indexOf(query.toLowerCase()) >= 0)
        const rank = p => { const i = featured.indexOf(p.id); return i < 0 ? featured.length : i }
        return list.sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label))
    }

    onOpened: { query = ""; search.text = "" }

    Column {
        x: 28
        width: parent.width - 56
        topPadding: 28
        bottomPadding: 22
        spacing: 0

        Item {
            width: parent.width; height: 60
            Column {
                Text { text: qsTr("Settings"); font.family: P.mono; font.pixelSize: 11; font.letterSpacing: 1; font.capitalization: Font.AllUppercase; color: P.faint }
                Text { text: qsTr("Models"); font.family: P.display; font.pixelSize: 32; font.weight: Font.ExtraBold; color: P.fg }
            }
            CloseButton { anchors.right: parent.right; anchors.rightMargin: -10; onClicked: sheet.close() }
        }
        Item { width: 1; height: 10 }
        Text {
            width: parent.width; wrapMode: Text.WordWrap
            text: sheet.models && sheet.models.providers.some(p => p.ready) ? qsTr("Your Hugz have models to think with. Connect more providers to use your own accounts and limits.") : qsTr("Connect a model so your Hugz can think. Pick any provider below.")
            color: P.muted; font.family: P.body; font.pixelSize: 15
        }
        Item { width: 1; height: 18 }
        Rectangle {
            id: orCard
            readonly property var provider: sheet.models ? sheet.models.providers.find(p => p.id === "openrouter") : null
            property string error: ""
            property bool exchanging: false
            visible: provider !== null && provider !== undefined && provider.source !== "yours"
            width: parent.width
            height: visible ? orCol.implicitHeight + 32 : 0
            radius: 20
            color: P.surface2
            border.color: Qt.alpha(P.grape, 0.35)
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0; color: Qt.alpha(P.grape, 0.14) }
                GradientStop { position: 1; color: P.surface2 }
            }
            Row {
                id: orCol
                x: 16; y: 16
                width: parent.width - 32
                spacing: 14
                Rectangle {
                    width: 44; height: 44; radius: 13
                    color: "#18181c"; border.color: Qt.rgba(1, 1, 1, 0.08)
                    Image { anchors.centerIn: parent; width: 24; height: 24; source: api.logoUrl("openrouter"); sourceSize: Qt.size(48, 48); fillMode: Image.PreserveAspectFit; smooth: true }
                }
                Column {
                    width: parent.width - 44 - 14 - orButton.width - 14
                    spacing: 2
                    Text { text: qsTr("Connect OpenRouter in one click"); color: P.fg; font.family: P.body; font.pixelSize: 15; font.weight: Font.DemiBold }
                    Text {
                        width: parent.width; wrapMode: Text.WordWrap
                        text: orCard.error ? orCard.error
                            : openrouter.busy ? qsTr("Finish signing in to OpenRouter in your browser, then come back here.")
                            : qsTr("Sign in with OpenRouter in your browser. One account gives your Hugz hundreds of models, including free ones.")
                        color: orCard.error ? P.coral : P.muted; font.family: P.body; font.pixelSize: 13
                    }
                    Text {
                        visible: openrouter.busy
                        text: qsTr("Cancel")
                        color: cancelHover.hovered ? P.fg : P.faint; font.family: P.body; font.pixelSize: 13; font.underline: cancelHover.hovered
                        HoverHandler { id: cancelHover; cursorShape: Qt.PointingHandCursor }
                        TapHandler { onTapped: openrouter.cancel() }
                    }
                }
                PillButton {
                    id: orButton
                    anchors.verticalCenter: parent.verticalCenter
                    implicitHeight: 40
                    loading: openrouter.busy || orCard.exchanging
                    enabled: !openrouter.busy && !orCard.exchanging
                    text: orCard.exchanging ? qsTr("Connecting") : openrouter.busy ? qsTr("Waiting") : qsTr("Connect")
                    onClicked: { orCard.error = ""; openrouter.start() }
                }
            }
            Connections {
                target: openrouter
                function onFailed(message) { orCard.error = message }
                function onCodeReceived(code, verifier) {
                    orCard.exchanging = true
                    api.call("POST", "/api/connect/openrouter", { code: code, verifier: verifier }, (status, data) => {
                        orCard.exchanging = false
                        if (status !== 200) { orCard.error = (data && data.error) || qsTr("OpenRouter didn't confirm the connection. Try again."); return }
                        sheet.modelsUpdated(data)
                    })
                }
            }
        }
        Item { width: 1; height: orCard.visible ? 14 : 0 }
        Rectangle {
            id: ccCard
            width: parent.width
            height: ccRow.implicitHeight + 32
            radius: 20
            color: P.surface2
            border.color: claude.ready ? Qt.alpha("#d97757", 0.55) : P.line
            Component.onCompleted: claude.refresh()
            Row {
                id: ccRow
                x: 16; y: 16
                width: parent.width - 32
                spacing: 14
                Rectangle {
                    width: 44; height: 44; radius: 13
                    color: "#d97757"
                    Text { anchors.centerIn: parent; text: "✻"; color: "#1a0f0a"; font.pixelSize: 24; font.weight: Font.Bold }
                }
                Column {
                    width: parent.width - 44 - 14 - ccButton.width - 14
                    spacing: 2
                    Text {
                        text: claude.ready ? qsTr("Claude Code is doing the thinking") : qsTr("Use your Claude plan")
                        color: P.fg; font.family: P.body; font.pixelSize: 15; font.weight: Font.DemiBold
                    }
                    Text {
                        width: parent.width; wrapMode: Text.WordWrap
                        text: claude.error ? claude.error
                            : !claude.installed ? qsTr("Have Claude Pro or Max? Install Claude Code on this computer and your Hugz think with it, on your plan. No API key.")
                            : claude.signingIn ? qsTr("Finish signing in to Claude in your browser, then come back here.")
                            : !claude.loggedIn ? qsTr("Claude Code %1 is installed. Sign in once and your Hugz can use it.").arg(claude.version)
                            : claude.enabled ? qsTr("Every Hugz on this computer thinks with Claude Code, on %1. Tools, approvals and memory work the same.").arg(claude.plan || qsTr("your Claude account"))
                            : qsTr("Signed in. Turn it on and your Hugz on this computer think with Claude Code instead of the models below.")
                        color: claude.error ? P.coral : P.muted; font.family: P.body; font.pixelSize: 13
                    }
                    Text {
                        visible: !claude.installed
                        text: "curl -fsSL https://claude.ai/install.sh | bash"
                        color: P.faint; font.family: P.mono; font.pixelSize: 12
                    }
                }
                PillButton {
                    id: ccButton
                    anchors.verticalCenter: parent.verticalCenter
                    implicitHeight: 40
                    tone: claude.enabled && claude.loggedIn ? "soft" : "solid"
                    loading: claude.checking || claude.signingIn
                    enabled: !claude.checking && !claude.signingIn
                    text: !claude.installed ? qsTr("How to install") : !claude.loggedIn ? qsTr("Sign in") : claude.enabled ? qsTr("Turn off") : qsTr("Turn on")
                    onClicked: {
                        if (!claude.installed) Qt.openUrlExternally("https://code.claude.com/docs/en/setup")
                        else if (!claude.loggedIn) claude.login()
                        else claude.enabled = !claude.enabled
                    }
                }
            }
        }
        Item { width: 1; height: 14 }
        Field {
            id: search
            width: parent.width; implicitHeight: 44
            leftPadding: 44
            placeholderText: qsTr("Search %1 providers").arg(sheet.models ? sheet.models.providers.length : 30)
            onTextChanged: sheet.query = text
            Icon { x: 16; anchors.verticalCenter: parent.verticalCenter; name: "search"; size: 17; color: P.faint }
        }
        Item { width: 1; height: 8 }

        SectionLabel { text: qsTr("Connected"); leftPadding: 4; visible: sheet.sorted.some(p => p.ready) }
        Column { width: parent.width; spacing: 8; Repeater { model: sheet.sorted.filter(p => p.ready); ProviderRow { provider: modelData } } }
        SectionLabel { text: sheet.query ? qsTr("Results") : qsTr("Add a provider"); leftPadding: 4; visible: sheet.sorted.some(p => !p.ready) }
        Column { width: parent.width; spacing: 8; Repeater { model: sheet.sorted.filter(p => !p.ready); ProviderRow { provider: modelData } } }

        Item { width: 1; height: 16 }
        Row {
            spacing: 8
            width: parent.width
            Icon { name: "lock"; size: 14; color: P.faint; anchors.verticalCenter: parent.verticalCenter }
            Text { width: parent.width - 22; wrapMode: Text.WordWrap; text: qsTr("Keys are checked with the provider, encrypted, and only used for your own Hugz."); color: P.faint; font.family: P.body; font.pixelSize: 12 }
        }
    }

    component ProviderRow: Rectangle {
        id: row
        property var provider
        property bool busy: false
        property string error: ""
        readonly property bool expanded: sheet.openId === provider.id

        width: parent ? parent.width : 400
        height: rowCol.implicitHeight
        radius: 20
        color: expanded ? P.surface2 : rowHover.hovered ? Qt.alpha(P.surface2, 0.8) : Qt.alpha(P.surface2, 0.5)
        border.color: expanded ? "#3a3a42" : P.line
        Behavior on color { ColorAnimation { duration: 120 } }

        HoverHandler { id: rowHover }

        Column {
            id: rowCol
            width: parent.width
            bottomPadding: row.expanded ? 16 : 0

            Item {
                width: parent.width; height: 64
                Rectangle {
                    x: 14; width: 40; height: 40; radius: 12
                    anchors.verticalCenter: parent.verticalCenter
                    color: "#18181c"; border.color: Qt.rgba(1, 1, 1, 0.07)
                    Image { anchors.centerIn: parent; width: 22; height: 22; source: api.logoUrl(row.provider.id); sourceSize: Qt.size(44, 44); fillMode: Image.PreserveAspectFit; smooth: true }
                }
                Column {
                    x: 68; width: parent.width - 68 - 140
                    anchors.verticalCenter: parent.verticalCenter
                    Text { text: row.provider.label; color: P.fg; font.family: P.body; font.pixelSize: 15; font.weight: Font.DemiBold }
                    Text { text: row.provider.blurb; color: P.muted; font.family: P.body; font.pixelSize: 12; elide: Text.ElideRight; width: parent.width }
                }
                Rectangle {
                    visible: row.provider.source !== null && row.provider.source !== undefined
                    anchors.right: parent.right; anchors.rightMargin: 40; anchors.verticalCenter: parent.verticalCenter
                    height: 24; width: badge.implicitWidth + 20; radius: 12
                    color: row.provider.source === "yours" ? Qt.alpha(P.mint, 0.12) : Qt.alpha(P.sky, 0.12)
                    Text { id: badge; anchors.centerIn: parent; text: row.provider.source === "yours" ? "●  ··" + row.provider.last4 : qsTr("●  Included"); color: row.provider.source === "yours" ? P.mint : P.sky; font.family: P.body; font.pixelSize: 12; font.weight: Font.Medium }
                }
                Icon { anchors.right: parent.right; anchors.rightMargin: 16; anchors.verticalCenter: parent.verticalCenter; name: "chevronDown"; size: 16; color: rowHover.hovered ? P.fg : P.faint; rotation: row.expanded ? 180 : 0; Behavior on rotation { NumberAnimation { duration: 220; easing.type: Easing.OutBack } } }
                TapHandler { onTapped: sheet.openId = row.expanded ? "" : row.provider.id }
                HoverHandler { cursorShape: Qt.PointingHandCursor }
            }

            Column {
                visible: row.expanded
                x: 14; width: parent.width - 28
                spacing: 10
                Row {
                    width: parent.width
                    spacing: 8
                    Field {
                        id: keyField
                        width: parent.width - saveButton.width - 8
                        implicitHeight: 44
                        echoMode: TextInput.Password
                        font.family: text ? P.mono : P.body
                        font.pixelSize: 13
                        placeholderText: row.provider.source === "yours" ? qsTr("Paste a new key to replace it") : qsTr("Paste your %1 API key").arg(row.provider.label)
                        onAccepted: saveButton.clicked()
                    }
                    PillButton {
                        id: saveButton
                        tone: "soft"
                        implicitHeight: 44
                        loading: row.busy
                        enabled: !row.busy && keyField.text.trim().length >= 12
                        text: row.busy ? qsTr("Checking") : qsTr("Save")
                        onClicked: {
                            row.busy = true
                            row.error = ""
                            api.call("PUT", "/api/keys/" + row.provider.id, { key: keyField.text.trim() }, (status, data) => {
                                row.busy = false
                                if (status !== 200) { row.error = (data && data.error) || qsTr("Couldn't save the key. Try again."); return }
                                keyField.text = ""
                                sheet.openId = ""
                                sheet.modelsUpdated(data)
                            })
                        }
                    }
                }
                Item {
                    width: parent.width; height: 20
                    Text {
                        text: row.error ? row.error : qsTr("Get a %1 key ↗").arg(row.provider.label)
                        color: row.error ? P.coral : P.muted
                        font.family: P.body; font.pixelSize: 13
                        font.underline: !row.error && linkHover.hovered
                        width: parent.width - 100; elide: Text.ElideRight
                        HoverHandler { id: linkHover; cursorShape: row.error ? Qt.ArrowCursor : Qt.PointingHandCursor }
                        TapHandler { enabled: !row.error; onTapped: Qt.openUrlExternally(row.provider.keysUrl) }
                    }
                    Text {
                        visible: row.provider.source === "yours"
                        anchors.right: parent.right
                        text: qsTr("Remove key")
                        color: removeHover.hovered ? P.coral : P.muted
                        font.family: P.body; font.pixelSize: 13
                        HoverHandler { id: removeHover; cursorShape: Qt.PointingHandCursor }
                        TapHandler { onTapped: api.call("DELETE", "/api/keys/" + row.provider.id, null, (status, data) => { if (status === 200) sheet.modelsUpdated(data) }) }
                    }
                }
            }
        }
    }
}
