
function parseHex(sHex) {
    // Helper: Parse 4-digit hex (#RGBA) into [r, g, b, a]
    sHex = sHex.replace('#', '');
    let aoOut = [
        parseInt(sHex[0] + sHex[0], 16),
        parseInt(sHex[1] + sHex[1], 16),
        parseInt(sHex[2] + sHex[2], 16)
    ];
    if (sHex.length > 3) {
        aoOut.push(parseInt(sHex[3] + sHex[3], 16) / 255)
    }
    return aoOut;
}

// Helper: Linearly interpolate between low and high hex values.
function getInterpolatedColor(ratio) {
    const low = parseHex('#345');   // [0, 187, 221, 1]
    const high = parseHex('#0bd');  // [255, 0, 136, 1]

    const r = Math.round(low[0] + (high[0] - low[0]) * ratio);
    const g = Math.round(low[1] + (high[1] - low[1]) * ratio);
    const b = Math.round(low[2] + (high[2] - low[2]) * ratio);
    //const a = (low[3] + (high[3] - low[3]) * ratio).toFixed(2);

    return `rgb(${r}, ${g}, ${b})`;
}
const miniBar = {
    // Configurable outer dimensions
    iOuterWidth: 800,
    iOuterHeight:  50,
    iOneHour: 3600,
    iDaysToShow: 30, // Not implemented yet.
    iHorizBarInterval: 900,
    oData: null,
    init: function() {
        this.parseData();
        return this;
    },
    render: function() {
        const container = document.getElementById('chart-container');
//        const avEntries = Object.entries(studyTimerData);
        const avEntries = Object.entries(this.oData);
        let maxDuration = Math.max(...avEntries.map(([, item]) => item.iDuration));
        maxDuration = Math.min(maxDuration, this.iOneHour);

        const svgNS = "http://www.w3.org/2000/svg"; //////http://w3.org";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("width", this.iOuterWidth);
        svg.setAttribute("height", this.iOuterHeight);
        svg.setAttribute("viewBox", `0 0 ${this.iOuterWidth} ${this.iOuterHeight}`);
        svg.style.display = "block";

        // 1. Draw horizontal #222 lines at every 900 interval of iDuration
        for (let val = this.iHorizBarInterval; val < maxDuration; val += this.iHorizBarInterval) {
            const yPos = Math.round(this.iOuterHeight - (val / maxDuration) * this.iOuterHeight);
            const line = document.createElementNS(svgNS, "line");
            line.setAttribute("x1", 0);
            line.setAttribute("y1", yPos);
            line.setAttribute("x2", this.iOuterWidth);
            line.setAttribute("y2", yPos);
            line.setAttribute("stroke", "#2349");
            line.setAttribute("stroke-width", "1");
            svg.appendChild(line);
        }

        // 2. Draw bars relative to maxDuration
        const barGap = 4;
        const totalGaps = barGap * (avEntries.length + 1);
        const barWidth = Math.round(Math.max(1, (this.iOuterWidth - totalGaps) / avEntries.length));

        avEntries.forEach(([id, item], index) => {
            const ratio = item.iDuration / maxDuration;
            const barHeight = Math.ceil(ratio * this.iOuterHeight);
            const x = Math.round(barGap + index * (barWidth + barGap));
            const y = Math.round(this.iOuterHeight - barHeight);

            const rect = document.createElementNS(svgNS, "rect");
            rect.setAttribute("x", x);
            rect.setAttribute("y", y);
            rect.setAttribute("width", barWidth);
            rect.setAttribute("height", barHeight);
            rect.setAttribute("fill", getInterpolatedColor(ratio));

            // Native hover tooltip
            const title = document.createElementNS(svgNS, "title");
            title.textContent = `ID: ${id} | Date: ${item.sDate} | Duration: ${item.iDuration}`;
            rect.appendChild(title);

            svg.appendChild(rect);
        });

        container.innerHTML = "";
        container.appendChild(svg);
    },
    parseData: function() {
        // Fill empty days.
        let oDataCopy = JSON.parse(JSON.stringify(studyTimerData));
        let iPrevKey = -1;
        let iFirstKey = -1;
        this.oData = {};
        for (vKey in oDataCopy) {
            let iKey = parseInt(vKey);
            if (iPrevKey === -1) {
                // Set this as first, add to data and continue.
                iPrevKey = iKey;
                iFirstKey = iKey;
                this.oData[vKey] = oDataCopy[vKey];
                continue;
            }
            while ((iPrevKey + 1) < iKey) {
                iPrevKey++;
                // Add blanks.
                this.oData["" + iPrevKey] = {
                    iDuration: 0
                };
            }
            iPrevKey = iKey;
            this.oData[vKey] = oDataCopy[vKey];
        }
        /*
        DO NOT DELETE UNLESS YOU HAVE READ THE COMMENTS HERE...
        This pads new cols at the start to guarentee length.
        It probably mostly works, but I got bored before testing
        because there were heaps of entries when I created the page.
        let iDaysNatural = Object.keys(this.oData).length;
        let iDaysDiff = this.iDaysToShow - iDaysNatural;
        if (iDaysDiff > 0) {
            let oDataPadded = {};
            for (let iPadStart = iFirstKey - iDaysDiff)
            this.oDataPadded["" + iFirstKey - 100] = {
                iDuration: 0
            };
            iFirstKey++;
        }
        DO NOT DELETE UNLESS YOU HAVE READ THE COMMENTS HERE...
        */

        //this.oData = JSON.parse(JSON.stringify(studyTimerData));

        /*
        const avEntries = Object.entries(studyTimerData);

        avEntries.forEach(([id, item], index) => {
        });
        if (iDaysCount < this.iDaysToShow) {
        }
        */
    }
}

// Initial Render

document.addEventListener('DOMContentLoaded', function() {
   // your code here
    miniBar.init().render();
}, false);