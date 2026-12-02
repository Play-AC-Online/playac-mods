-- Driftwood Kiosk: what Anchovy does behind the counter.
--
-- The building itself (its model, its room, where it may stand, its hours) is
-- buildings.json. Everything the keeper says and does is this script, on the
-- room events and commands: keeper_talked, keeper_answered, cmd.sell and
-- cmd.keeper_animate.

local KIOSK = "example.driftwood-kiosk:kiosk"
local COCONUT = 0x2807
local TEA_PRICE = 50 -- a service, so no item and no lowest price
local COCONUT_PRICE = 600 -- an item may not sell below what Nook pays for it

local asking = false

on("entered_room", function(e)
  if e.building == KIOSK then cmd.keeper_animate("follow") end
end)

on("keeper_talked", function(e)
  if e.building ~= KIOSK then return nil end
  asking = true
  return {
    line = "Hey hey! Fresh off the beach today, chirp!",
    ask = {
      text = "What'll it be?",
      choices = { "Tea, 50 Bells", "Coconut, 600", "Just looking" },
    },
  }
end)

on("keeper_answered", function(e)
  if e.building ~= KIOSK or not asking then return nil end
  asking = false
  if e.choice == 3 or e.choice == 0 then
    return "No rush! The tide's not going anywhere, chirp."
  end
  local ok, _, code
  if e.choice == 1 then
    ok, _, code = cmd.sell{ price = TEA_PRICE }
    if ok then return { line = { "One cup of seaside tea, coming up!", "Ahh. Tastes like a sea breeze, chirp!" } } end
  else
    ok, _, code = cmd.sell{ item = COCONUT, price = COCONUT_PRICE }
    if ok then return "One coconut! Mind your toes when you plant it, chirp." end
  end
  if code == "command-cannot-pay" then return "Oops, you're a little short on Bells, chirp." end
  if code == "command-no-room" then return "Your pockets are full! Make some room first, chirp." end
  log("the sale did not go through:", code)
  return "Hmm, the till's stuck. Try again later, chirp."
end)
