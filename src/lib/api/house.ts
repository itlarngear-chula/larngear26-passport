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
    // Not query.size: it is missing on older browsers (Safari before 17.4).
    const qs = query.toString();
    return apiRequest<HouseMembersResponse>(
      `/api/houses/me/members${qs ? `?${qs}` : ""}`,
    );
  },
};

/** Typed client for /api/houses/me*. Switches to the mock when the flag is set. */
export const houseApi: typeof realHouseApi =
  camperMock?.houseApi ?? realHouseApi;
