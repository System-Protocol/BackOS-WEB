import { apiClient } from "./client";
import { parseFeaturesResponse, type FeatureInfo } from "@/lib/features/logic";

/**
 * `GET /features` of the back end: which optional features the server has installed, and which of
 * them are switched on (`ENABLED_FEATURES`). Any signed-in user may call it.
 *
 * The answer is read leniently (see `parseFeaturesResponse`): a server that predates the feature
 * mechanism, or an answer we do not understand, means "no optional feature", never an error screen.
 */
export const featuresApi = {
  list: async (): Promise<FeatureInfo[]> => parseFeaturesResponse(await apiClient.get<unknown>("/features")),
};
