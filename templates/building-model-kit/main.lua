-- My Model Building: what the keeper says.
--
-- The building itself (its model, room, keeper and hours) is buildings.json.
-- What the keeper says is this script, on keeper_talked: the player pressed A
-- on the keeper. Return a line, { line = { ... } } for several windows, or
-- { line = ..., ask = { text, choices } } for a question (keeper_answered then
-- gets the answer, and cmd.sell can take Bells there). Return nil and the
-- keeper says "shop.greeting" from messages.json, as they do with no script.

-- The building's key is your mod id, a colon and the kind's name in
-- buildings.json. The room events go to every mod, so compare it.
local SHOP = "yourname.my-model-building:bakery"

on("keeper_talked", function(e)
  if e.building ~= SHOP then return nil end
  local p = game.player()
  local name = p and p.name or "there"
  if game.time().hour < 9 then
    return { line = { "Morning, " .. name .. "!", "First batch out of the oven. Mind, it's hot." } }
  end
  return "Hello, " .. name .. "! Everything on the counters was baked today."
end)
