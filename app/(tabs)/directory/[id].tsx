import { Redirect, useLocalSearchParams } from "expo-router";

/**
 * Deep link saifamily://directory/<listingId> → the listing page (BUG-013). Named routes in this
 * folder (categories, create-listing, …) take precedence over this one.
 */
export default function DirectoryListingLink() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <Redirect href={{ pathname: "/(tabs)/directory/business-details", params: { id: id ?? "" } } as never} />;
}
