import QtQuick
import "Palette.js" as P

Column {
    id: root

    property var tool
    property bool answered: false
    signal decide(bool approved)

    readonly property var input: tool && tool.input ? tool.input : ({})
    readonly property bool isFileWrite: tool && ["filesWrite", "filesRename", "filesDelete"].indexOf(tool.name) >= 0
    readonly property bool needsYou: tool && (((tool.name === "callUser" || tool.name === "sendEmail" || tool.name === "browserSubmit" || tool.name.indexOf("__") > 0) && tool.state === "running") || tool.state === "ask")
    function short(p) { const s = String(p || ""); const parts = s.split("/"); return parts.length > 2 ? "…/" + parts.slice(-2).join("/") : s }
    readonly property string appName: tool && tool.name.indexOf("__") > 0 ? tool.name.split("__")[0] : ""
    readonly property string appAction: tool && tool.name.indexOf("__") > 0 ? tool.name.split("__").slice(1).join(" ").replace(/[_-]+/g, " ") : ""
    readonly property string host: { const u = (tool && tool.output && tool.output.url) || input.url || ""; const m = String(u).match(/^https?:\/\/([^/]+)/); return m ? m[1] : "" }
    readonly property string label: !tool ? "" :
        tool.name === "callUser" ? qsTr("Calling you: %1").arg(input.title || qsTr("needs you")) :
        tool.name === "sendEmail" ? qsTr("Email to %1: %2").arg(input.to || "").arg(input.subject || "") :
        tool.name === "remember" ? qsTr("Remembered: %1").arg(input.fact || "") :
        tool.name === "readWebpage" ? qsTr("Reading %1").arg(input.url || qsTr("a page")) :
        tool.name === "createAgent" ? qsTr("Created %1").arg(input.name || qsTr("a Hugz")) :
        tool.name === "setJob" ? qsTr("Saved its job") :
        tool.name === "browserOpen" ? qsTr("Opened %1").arg(root.host || qsTr("a page")) :
        tool.name === "browserRead" ? qsTr("Looked at %1").arg(root.host || qsTr("the page")) :
        tool.name === "browserClick" ? qsTr("Clicked “%1”").arg(input.target || "") :
        tool.name === "browserType" ? qsTr("Typed into “%1”").arg(input.field || "") :
        tool.name === "browserPress" ? qsTr("Pressed %1").arg(input.key || "") :
        tool.name === "browserSubmit" ? qsTr("Press “%1”? %2").arg(input.button || "").arg(input.what || "") :
        tool.name === "browserClose" ? qsTr("Closed the browser") :
        tool.name === "webSearch" ? qsTr("Searched the web: %1").arg(input.query || "") :
        tool.name === "webAnswer" ? qsTr("Looked up: %1").arg(input.question || "") :
        tool.name === "siteMap" ? qsTr("Mapped %1").arg(root.host || qsTr("a site")) :
        tool.name === "readPages" ? qsTr("Read %1 pages").arg(input.urls ? input.urls.length : "") :
        tool.name === "crawlSite" ? qsTr("Read pages on %1").arg(root.host || qsTr("a site")) :
        tool.name === "checkWebJob" ? qsTr("Checked on a web job") :
        tool.name === "filesList" ? qsTr("Looked in %1").arg(root.short(input.path) || qsTr("your folders")) :
        tool.name === "filesRead" ? qsTr("Read %1").arg(root.short(input.path)) :
        tool.name === "filesSearch" ? qsTr("Searched your files for “%1”").arg(input.query || "") :
        tool.name === "filesWrite" ? (tool.state === "ask" ? qsTr("Save %1?").arg(root.short(input.path)) : qsTr("Saved %1").arg(root.short(input.path))) :
        tool.name === "filesRename" ? (tool.state === "ask" ? qsTr("Rename %1 to %2?").arg(root.short(input.from)).arg(root.short(input.to)) : qsTr("Renamed %1 to %2").arg(root.short(input.from)).arg(root.short(input.to))) :
        tool.name === "filesDelete" ? (tool.state === "ask" ? qsTr("Move %1 to the trash?").arg(root.short(input.path)) : qsTr("Moved %1 to the trash").arg(root.short(input.path))) :
        root.appName ? qsTr("%1: %2").arg(root.appName.charAt(0).toUpperCase() + root.appName.slice(1)).arg(root.appAction) : tool.name

    width: parent ? parent.width : 400
    spacing: 0

    Rectangle {
        visible: root.needsYou
        width: Math.min(parent.width, 520)
        height: card.implicitHeight + 28
        radius: 18
        color: Qt.rgba(1, 0.77, 0.24, 0.07)
        border.color: Qt.rgba(1, 0.77, 0.24, 0.3)
        Column {
            id: card
            x: 14; y: 14; width: parent.width - 28; spacing: 6
            Row {
                spacing: 8
                width: parent.width
                Icon { name: root.iconName; size: 17; color: P.sun; anchors.verticalCenter: parent.verticalCenter }
                Text { width: parent.width - 26; wrapMode: Text.WordWrap; text: root.label; color: P.fg; font.family: P.body; font.pixelSize: 14; font.weight: Font.DemiBold }
            }
            Text {
                width: parent.width; wrapMode: Text.WordWrap; maximumLineCount: 5; elide: Text.ElideRight
                text: root.tool && root.tool.name === "callUser" ? (root.input.detail || "") : root.isFileWrite ? (root.input.why || "") : root.appName ? JSON.stringify(root.input, null, 2) : (root.input.body || "")
                visible: text.length > 0
                color: P.muted; font.family: P.body; font.pixelSize: 13
            }
            Rectangle {
                visible: root.tool && root.tool.name === "filesWrite" && !!root.input.content
                width: parent.width
                height: Math.min(preview.implicitHeight + 20, 160)
                radius: 12
                color: Qt.rgba(0, 0, 0, 0.35)
                clip: true
                Text {
                    id: preview
                    x: 12; y: 10; width: parent.width - 24
                    text: String(root.input.content || "").split("\n").slice(0, 8).join("\n")
                    wrapMode: Text.WrapAnywhere
                    color: P.muted; font.family: P.mono; font.pixelSize: 12
                }
            }
            Item { width: 1; height: 4 }
            Row {
                spacing: 8
                visible: !root.answered
                PillButton { implicitHeight: 36; font.pixelSize: 13; text: root.tool && root.tool.name === "callUser" ? qsTr("I've done it") : root.tool && root.tool.name === "filesDelete" ? qsTr("Move to trash") : root.isFileWrite ? qsTr("Allow") : qsTr("Approve"); onClicked: root.decide(true) }
                PillButton { tone: "soft"; implicitHeight: 36; font.pixelSize: 13; text: root.tool && root.tool.name === "callUser" ? qsTr("Later") : qsTr("Decline"); onClicked: root.decide(false) }
            }
            Text { visible: root.answered; text: qsTr("Sent your answer…"); color: P.muted; font.family: P.body; font.pixelSize: 13 }
        }
    }

    readonly property string iconName: !tool ? "check" :
        tool.name === "callUser" ? "phone" : tool.name === "sendEmail" ? "mail" : tool.name === "remember" ? "memory" :
        tool.name === "readWebpage" || tool.name.indexOf("browser") === 0 || ["webSearch", "webAnswer", "siteMap", "readPages", "crawlSite", "checkWebJob"].indexOf(tool.name) >= 0 ? "globe" : tool.name === "createAgent" ? "plus" : tool.name === "setJob" ? "job" : "check"

    Row {
        visible: !root.needsYou
        spacing: 8
        height: 26
        Icon {
            name: root.iconName
            size: 15
            color: lineText.color
            anchors.verticalCenter: parent.verticalCenter
            SequentialAnimation on opacity {
                running: root.tool && root.tool.state === "running"
                loops: Animation.Infinite
                NumberAnimation { to: 0.35; duration: 500 }
                NumberAnimation { to: 1; duration: 500 }
            }
        }
        Text {
            id: lineText
            width: Math.min(root.width - 20, 560)
            elide: Text.ElideRight
            anchors.verticalCenter: parent.verticalCenter
            text: root.tool && root.tool.state === "denied" ? qsTr("You said no: %1").arg(root.label) : root.label
            color: !root.tool ? P.muted : root.tool.state === "denied" || root.tool.state === "error" ? P.coral : root.tool.state === "running" ? P.muted : P.mint
            font.family: P.body; font.pixelSize: 13
        }
    }
}
