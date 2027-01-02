-- LootRollPR: report live CLM PR for rollers in a Gargul roll-off.
-- Uses Gargul's public Event API (CLM_EXTERNAL_EVENT_ITEM_AWARDED's sibling
-- events) and CLM's live active-raid roster so the numbers match the
-- CLM standings decision table, not a stale snapshot.

local ADDON, ns = ...

local PREFIX = "LootRollPR"
local DB
local lastSummary
local peers = {}
local elected = nil -- nil = election in flight, true = me, false = someone else
local electionGen = 0
local pending = {}

local function clmModules()
    local CLM = _G.CLM
    return CLM and CLM.MODULES
end

local function fmt(n)
    if type(n) ~= "number" then return tostring(n or "?") end
    return ("%g"):format(n)
end

local function printLocal(msg)
    DEFAULT_CHAT_FRAME:AddMessage("|cff00ff96LootRollPR|r " .. msg)
end

local function groupChannel()
    if IsInRaid() then return "RAID" end
    if IsInGroup() then return "PARTY" end
    return nil
end

local function nameKey(name)
    name = tostring(name or "")
    name = name:match("^([^%-]+)") or name
    return name:lower()
end

local function myKey()
    return nameKey(GetUnitName("player", true) or UnitName("player") or "")
end

local function out(msg, localOnly)
    if localOnly or not DB or not DB.announce then
        printLocal(msg)
        return
    end
    local channel = groupChannel()
    if not channel then
        printLocal(msg)
        return
    end
    if elected == true then
        SendChatMessage(msg, channel)
    elseif elected == nil then
        pending[#pending + 1] = msg
    end
    -- elected == false: another addon user announces it
end

local function resolveElection()
    if not DB or not DB.announce then
        elected = false
        pending = {}
        return
    end
    if not groupChannel() then
        elected = true
        for _, msg in ipairs(pending) do printLocal(msg) end
        pending = {}
        return
    end
    local keys = {}
    for key in pairs(peers) do keys[#keys + 1] = key end
    table.sort(keys)
    elected = (keys[1] == myKey()) and true or false
    local queued = pending
    pending = {}
    for _, msg in ipairs(queued) do out(msg) end
end

local function onRollOffStarted()
    electionGen = electionGen + 1
    local gen = electionGen
    peers = {}
    elected = nil
    pending = {}
    if not DB or not DB.announce then
        elected = false
        return
    end
    local channel = groupChannel()
    if not channel then
        elected = true
        return
    end
    peers[myKey()] = true
    C_ChatInfo.SendAddonMessage(PREFIX, "Q", channel)
    C_Timer.After(1, function()
        if gen == electionGen then resolveElection() end
    end)
end

local function onAddonMessage(_, prefix, message, channel, sender)
    if prefix ~= PREFIX or not DB or not DB.announce then return end
    if message == "Q" then
        C_ChatInfo.SendAddonMessage(PREFIX, "A", channel or groupChannel() or "PARTY")
        peers[nameKey(sender)] = true
    elseif message == "A" then
        peers[nameKey(sender)] = true
    end
end

-- Resolve a Gargul roll player name to a CLM profile.
-- Forever rolls can carry "First Last" or just "First"; non-Forever names
-- may carry "-Realm".
local function findProfile(player)
    local M = clmModules()
    if not M or not M.ProfileManager then return nil end
    local pm = M.ProfileManager
    local name = tostring(player or "")
    if name == "" then return nil end

    local prof = pm:GetProfileByName(name)
    if prof then return prof end

    local base = name:match("^([^%-]+)") or name
    if base ~= name then
        prof = pm:GetProfileByName(base)
        if prof then return prof end
    end

    local key = base:lower()
    local hit
    for _, p in pairs(pm:GetProfiles()) do
        local pn = (p:Name() or ""):lower()
        if pn == key or pn:sub(1, #key + 1) == key .. " " then
            if hit then return nil end -- ambiguous first name
            hit = p
        end
    end
    return hit
end

local function rosterFor(guid)
    local M = clmModules()
    if not M or not M.RaidManager then return nil end
    local rm = M.RaidManager
    local function inRaid(raid)
        if not raid then return nil end
        local ok, active = pcall(raid.IsActive, raid)
        if not ok or not active then return nil end
        local roster = raid:Roster()
        if roster and roster:IsProfileInRoster(guid) then return roster end
        return nil
    end
    local roster = inRaid(rm:GetRaid())
    if roster then return roster end
    local ok, raids = pcall(rm.ListRaids, rm)
    if not ok or type(raids) ~= "table" then return nil end
    for _, raid in pairs(raids) do
        roster = inRaid(raid)
        if roster then return roster end
    end
end

-- Returns pr, ep, gp, name or nil, reason
local function scorePlayer(player)
    local M = clmModules()
    if not M then return nil, "CLM not loaded" end
    local prof = findProfile(player)
    if not prof then return nil, "not in CLM profiles" end
    local guid = prof:GUID()
    local roster = rosterFor(guid)
    if not roster then return nil, "not in an active CLM raid" end
    return roster:Priority(guid), roster:Standings(guid), roster:GP(guid), prof:Name()
end

local function currentRolls()
    local G = _G.Gargul
    local R = G and G.RollOff
    local rolls = R and R.CurrentRollOff and R.CurrentRollOff.Rolls
    return rolls, R and R.CurrentRollOff
end

-- A roll is OS when its bracket's 5th field (isOS) is set, e.g. {L["OS"], 1, 99, 3, true, false}
local function isOffSpecRoll(roll, current)
    local brackets = current and current.SupportedRolls
    if type(brackets) ~= "table" then return false end
    for _, bracket in pairs(brackets) do
        if type(bracket) == "table" and bracket[1] == roll.classification then
            return bracket[5] and true or false
        end
    end
    return false
end

local function rollTag(os)
    return os and " (OS)" or ""
end

local function printSummary(summary, localOnly)
    if not summary or #summary.rolls == 0 then
        printLocal("No roll summary yet.")
        return
    end
    out(("Roll summary — %s"):format(summary.item), localOnly)
    for _, r in ipairs(summary.rolls) do
        if r.pr then
            out(("  %s%s — %d — PR %s (EP %s / GP %s)"):format(r.name, rollTag(r.os), r.amount, fmt(r.pr), fmt(r.ep), fmt(r.gp)), localOnly)
        else
            out(("  %s%s — %d — %s"):format(r.name, rollTag(r.os), r.amount, r.err or "no PR"), localOnly)
        end
    end
end

local function buildSummary()
    local rolls, current = currentRolls()
    if not rolls or #rolls == 0 then return nil end
    local best = {}
    for _, roll in ipairs(rolls) do
        local cur = best[roll.player]
        if not cur or (roll.amount or 0) > (cur.amount or 0) then
            best[roll.player] = roll
        end
    end
    local list = {}
    for _, roll in pairs(best) do
        local pr, ep, gp, name = scorePlayer(roll.player)
        list[#list + 1] = {
            name = name or roll.player,
            amount = roll.amount or 0,
            pr = pr,
            ep = ep,
            gp = gp,
            os = isOffSpecRoll(roll, current),
            err = (not pr) and ep or nil,
        }
    end
    -- MS before OS always; then PR desc; then roll desc
    table.sort(list, function(a, b)
        if a.os ~= b.os then return not a.os end
        local ap, bp = a.pr or -1, b.pr or -1
        if ap ~= bp then return ap > bp end
        if a.amount ~= b.amount then return a.amount > b.amount end
        return a.name < b.name
    end)
    local item = (current and (current.itemLink or current.itemName)) or "item"
    return { item = item, rolls = list }
end

local function onRollAccepted()
    local rolls, current = currentRolls()
    local roll = rolls and rolls[#rolls]
    if not roll then return end
    local tag = rollTag(isOffSpecRoll(roll, current))
    local pr, ep, gp, name = scorePlayer(roll.player)
    if pr then
        out(("%s%s rolled %d — PR %s (EP %s / GP %s)"):format(name, tag, roll.amount or 0, fmt(pr), fmt(ep), fmt(gp)))
    else
        out(("%s%s rolled %d — %s"):format(roll.player, tag, roll.amount or 0, ep or "no PR"))
    end
end

local function onRollOffStopped()
    lastSummary = buildSummary()
    printSummary(lastSummary)
    electionGen = electionGen + 1
    elected = nil
end

local hooked = false
local function hookGargul()
    if hooked then return true end
    local G = _G.Gargul
    if not G or not G.Events or not G.RollOff then return false end
    hooked = G.Events:register("LootRollPR_rollAccepted", "GL.ROLLOFF_ROLL_ACCEPTED", onRollAccepted) and true or false
    if not hooked then return false end
    G.Events:register("LootRollPR_rollOffStopped", "GL.ROLLOFF_STOPPED", onRollOffStopped)
    G.Events:register("LootRollPR_rollOffStarted", "GL.ROLLOFF_STARTED", onRollOffStarted)
    if C_ChatInfo and C_ChatInfo.RegisterAddonMessagePrefix then
        C_ChatInfo.RegisterAddonMessagePrefix(PREFIX)
    end
    return true
end

local frame = CreateFrame("Frame")
frame:RegisterEvent("ADDON_LOADED")
frame:RegisterEvent("PLAYER_LOGIN")
frame:SetScript("OnEvent", function(self, event, arg1)
    if event == "ADDON_LOADED" then
        if arg1 == ADDON then
            LootRollPRDB = LootRollPRDB or {}
            DB = LootRollPRDB
            if DB.announce == nil then DB.announce = true end
        elseif arg1 == "Gargul" then
            hookGargul()
        end
    elseif event == "PLAYER_LOGIN" then
        self:UnregisterEvent("ADDON_LOADED")
        self:RegisterEvent("CHAT_MSG_ADDON")
        if not hookGargul() then
            printLocal("Gargul not loaded — PR reporting inactive.")
        end
    elseif event == "CHAT_MSG_ADDON" then
        onAddonMessage(self, arg1, arg2, arg3, arg4)
    end
end)

local function trim(s)
    return (s:gsub("^%s*(.-)%s*$", "%1"))
end

local function statusText()
    local G = _G.Gargul
    local M = clmModules()
    local parts = {}
    parts[#parts + 1] = "Gargul: " .. ((G and G.RollOff) and "detected" or "not loaded")
    parts[#parts + 1] = "hooked: " .. (hooked and "yes" or "no")
    parts[#parts + 1] = "CLM: " .. (M and "loaded" or "not loaded")
    local me = GetUnitName("player", true) or UnitName("player") or ""
    local pr, ep, gp, name = scorePlayer(me)
    if pr then
        parts[#parts + 1] = ("You: %s — PR %s (EP %s / GP %s)"):format(name, fmt(pr), fmt(ep), fmt(gp))
    else
        parts[#parts + 1] = "You: " .. tostring(ep or "no PR")
    end
    return table.concat(parts, " | ")
end

SLASH_LOOTROLLPR1 = "/lrp"
SLASH_LOOTROLLPR2 = "/lootrollpr"
SlashCmdList["LOOTROLLPR"] = function(msg)
    msg = trim((msg or ""):lower())
    if msg == "" or msg == "announce" then
        DB.announce = not DB.announce
        printLocal("Raid announcements " .. (DB.announce and "ON" or "OFF (local only)"))
    elseif msg == "on" or msg == "off" then
        DB.announce = (msg == "on")
        printLocal("Raid announcements " .. (DB.announce and "ON" or "OFF"))
    elseif msg == "summary" then
        printSummary(lastSummary, true)
    elseif msg == "status" then
        printLocal(statusText())
    else
        printLocal("Usage: /lrp [announce|on|off|summary|status]")
    end
end
