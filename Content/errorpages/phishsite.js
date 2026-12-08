var sRealPageUrl = realPageURL();
var sMainTitle = L_TopFrameUnsafe_TEXT;
var sOriginalSite = "";
var sContentLocations = contentLocations();

function realPageURL() {
    "use strict";
    var urlresult = '';
    var DocURL = document.location.href;

    var BeginURL = DocURL.indexOf("#", 1) + 1;
    urlresult = DocURL.substring(BeginURL);

    if (!isExternalUrlSafeForNavigation(urlresult)) {
        urlresult = window.document.location.toString();
    }
    return urlresult;
}

function closePage() {
    "use strict";
    window.close();
}

function makeReportURL() {
    "use strict";
    window.external.msReportSafeUrl();
}

function makeLearnPhishingURL() {
    "use strict";
    var sLearnURL = 'https://go.microsoft.com/fwlink/?LinkId=133216&t=' + threats();
    top.location.replace(sLearnURL);
}

function makeLearnMalwareURL() {
    "use strict";
    var sLearnURL = 'https://go.microsoft.com/fwlink/?LinkId=133217&t=' + threats();
    top.location.replace(sLearnURL);
}

function threats() {
    "use strict";
    var threats = '0';

    var DocQuery = document.location.search;
    var BeginThreats = DocQuery.indexOf("Threats=");

    if (BeginThreats > 0) {
        BeginThreats += 8;
        var EndThreats = DocQuery.indexOf("&", BeginThreats);

        if (EndThreats > 0) {
            threats = DocQuery.substring(BeginThreats, EndThreats);
        } else {
            threats = DocQuery.substring(BeginThreats);
        }
    }

    return threats;
}

function contentLocations() {
    "use strict";
    var hostname = '0';

    var DocQuery = document.location.search;
    var BeginHostname = DocQuery.indexOf("Host=");

    if (BeginHostname > 0) {
        BeginHostname += 5;
        var EndHostname = DocQuery.indexOf("&", BeginHostname);

        if (EndHostname > 0) {
            hostname = DocQuery.substring(BeginHostname, EndHostname);
        } else {
            hostname = DocQuery.substring(BeginHostname);
        }
    }

    
    if (DocQuery.indexOf("BlockedDomain=") > 0) {
        sMainTitle = L_ContentUnsafe_TEXT;
        sOriginalSite = L_Content_TEXT + hostname;
        return blockedDomain();
    }

    return hostname;
}



function blockedDomain() {
    "use strict";
    var blockedName = "0";
    var BeginBlockedName = DocQuery.indexOf("BlockedDomain=");

    if (BeginBlockedName > 0) {
        BeginBlockedName += 14;
        var EndBlockedName = DocQuery.indexOf("&", BeginBlockedName);

        if (EndBlockedName > 0) {
            blockedName = DocQuery.substring(BeginBlockedName, EndBlockedName);
        } else {
            blockedName = DocQuery.substring(BeginBlockedName);
        }
    }
    return blockedName;
}

function blockOverride() {
    "use strict";
    var blockOverride = '0';

    var DocQuery = document.location.search;
    var BeginBlock = DocQuery.indexOf("Block=");

    if (BeginBlock > 0) {
        BeginBlock += 6;
        var EndBlock = DocQuery.indexOf("&", BeginBlock);

        if (EndBlock > 0) {
            blockOverride = DocQuery.substring(BeginBlock, EndBlock);
        } else {
            blockOverride = DocQuery.substring(BeginBlock);
        }
    }

    return blockOverride;
}

function BodyLoad() {
    "use strict";
    
    var iThreats = threats();

    

    
    var iPhishing = 4;

    
    var iMalware = 16;

    if (iThreats & iPhishing) {
        document.getElementById("PhishingLearn").style.display = "block";
        document.getElementById("PhishingThreat").style.display = "list-item";
        document.getElementById("PhishingThreat").innerText = L_PhishingThreat_TEXT;
    } else {
        document.getElementById("PhishingLearn").style.display = "none";
    }

    if (iThreats & iMalware) {
        document.getElementById("MalwareLearn").style.display = "block";
        document.getElementById("MalwareThreat").style.display = "list-item";
        document.getElementById("MalwareThreat").innerText = L_MalwareThreat_TEXT;
    } else {
        document.getElementById("MalwareLearn").style.display = "none";
    }

    
    var iBlockOverride = blockOverride();

    if (iBlockOverride == 0) {
        document.getElementById("DoOverride").style.display = "block";
        document.getElementById("overrideLink").href = sRealPageUrl;
    } else {
        document.getElementById("DoOverride").style.display = "none";
    }

    document.getElementById("contentlocations").innerText = sContentLocations;
    if (sOriginalSite) {
        document.getElementById("hostsite").innerText = sOriginalSite;
    }
    document.getElementById("mainTitle").innerText = sMainTitle;

    
    removeNoScriptElements();

    reverseCornersForRTL();

    document.getElementById("moreInformationDropdownLink").setAttribute("aria-label", L_MOREINFO_TEXT);
    
}

function reverseCornersForRTL() {
    "use strict";
    if (document.dir == "rtl") {
        document.getElementById("top_leading_corner").src = "ne.gif";
        document.getElementById("top_trailing_corner").src = "nw.gif";
        document.getElementById("bottom_leading_corner").src = "se.gif";
        document.getElementById("bottom_trailing_corner").src = "sw.gif";
        document.getElementById("mainTitleAlign").align = "right";
        document.getElementById("phishAlign").align = "right";
        document.getElementById("whatIsPF2Align").align = "right";
    }
}

function expandCollapseIM(elem) {
    "use strict";
    if (document.getElementById) {
        var ecBlock = document.getElementById(elem);

        if (ecBlock !== null) {
            if (ecBlock.currentStyle.display === "block") {
                
                ecBlock.style.display = "none";
            } else {
                
                ecBlock.style.display = "block";
            }
        }
    }
}
