ALTER TABLE "Room"
ADD CONSTRAINT "Room_roomCode_length_check"
CHECK (char_length("roomCode") = 6);
