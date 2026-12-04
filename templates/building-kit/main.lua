-- My Building: what the keeper says.
--
-- The building itself (its colours, sign, room, keeper and hours) is
-- buildings.json. What the keeper says is this script, on keeper_talked:
-- the player pressed A on the keeper. Return a line, { line = { ... } } for
-- several windows, or { line = ..., ask = { text, choices } } for a question
-- (keeper_answered then gets the answer, and cmd.sell can take Bells
-- there). Return nil and the keeper says "shop.greeting" from
-- messages.json, as they do with no script at all.

-- The building's key is your mod id, a colon and the kind's name in
-- buildings.json. The room events go to every mod, so compare it.
local SHOP = "yourname.my-building:shop"

on("keeper_talked", function(e)
  if e.building ~= SHOP then return nil end
  local p = game.player()
  local name = p and p.name or "there"
  if game.time().hour >= 18 then
    return { line = { "Evening, " .. name .. "!", "I'm just tidying the thread. Come back tomorrow for a fitting." } }
  end
  return "Hello, " .. name .. "! Every button in here was sewn on by hand."
end)
