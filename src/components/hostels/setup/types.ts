export type RoomStatus = "vacant" | "occupied" | "occupied_partial" | "maintenance" | "inactive";

export type Floor = {
  id: string;
  name: string;
  created_at: string;
};

export type Room = {
  id: string;
  floor_id: string;
  room_number: string;
  capacity: number;
  rent_amount: number | null;
  status: RoomStatus;
  created_at: string;
  occupancy: number;
};

export type SetupAction =
  | { type: "add-floors" }
  | { type: "add-rooms"; floor: Floor }
  | { type: "edit-floor"; floor: Floor }
  | { type: "edit-room"; floor: Floor; room: Room };
