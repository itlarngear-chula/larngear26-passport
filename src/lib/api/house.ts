import { camperMock } from "@/mocks/camper/mock-api";
import type {
  HouseDetail,
  HouseMeResponse,
  HouseMembersParams,
  HouseMembersResponse,
} from "@/types/house";
import { apiRequest } from "./request";

const realHouseApi = {
  /** GET /api/houses/me. null when the camper has no house yet. */
  async getMyHouse(): Promise<HouseDetail | null> {
    const { house } = await apiRequest<HouseMeResponse>("/api/houses/me");
    return house;
  },

  /** GET /api/houses/me/members. Out-of-range limit/offset: VALIDATION_ERROR. */
  getHouseMembers(
    params: HouseMembersParams = {},
  ): Promise<HouseMembersResponse> {
    const query = new URLSearchParams();
    if (params.limit !== undefined) query.set("limit", String(params.limit));
    if (params.offset !== undefined) query.set("offset", String(params.offset));
    const qs = query.size > 0 ? `?${query}` : "";
    return apiRequest<HouseMembersResponse>(`/api/houses/me/members${qs}`);
  },
};

/** Typed client for /api/houses/me*. Switches to the mock when the flag is set. */
export const houseApi: typeof realHouseApi =
  camperMock?.houseApi ?? realHouseApi;
