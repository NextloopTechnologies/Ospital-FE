"use client";

import { DataTable } from "@/components/DataTable";
import DeletePopup from "@/components/DeletePopup";
import LoadingOverlay from "@/components/LoadingOverlay";
import { useHospital, useResetPageOnHospitalChange } from "@/components/shell/HospitalProvider";
import { ClaimsSummaryCards } from "@/components/claims/ClaimsSummaryCards";
import { getClaimsSummary } from "@/services/hospitals";
import type { ClaimsSummary } from "@/types/hospital";
import { deleteClaims, getClaimsByParams } from "@/services/claims";
import { format } from "date-fns";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Cookies from "js-cookie";
import { getUsersDropdown } from "@/services/users";
import { getComments } from "@/services/comments";

export default function ClaimsContent() {
  const [mounted, setMounted] = useState(false); // ✅ important

  const [loading, setLoading] = useState(false);
  const [claims, setClaims] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(1);

  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [summary, setSummary] = useState<ClaimsSummary | null>(null);
  const [totalItems, setTotalItems] = useState(0);
  const [searchData, setSearchData] = useState({
    insuranceCompany: "",
    selectedStatuses: [],
    selectedDate: "",
    debouncedSearchTerm: "",
  });

  const [users, setUsers] = useState([]);
  const [loggedInUserRole, setLoggedInUserRole] = useState<string | null>(null);
  const [commentsCountMap, setCommentsCountMap] = useState({});

  const searchParams = useSearchParams();
  const patientNameFromQuery = searchParams.get("patientName") || "";

  const roles = Cookies.get("user_role")?.split(",") || [];
  const { hospitalId, scopeParams, ready: hospitalReady } = useHospital();

  // ✅ Ensure client-only rendering after mount
  useEffect(() => {
    setMounted(true);

    setLoggedInUserRole(localStorage.getItem("userRole"));
  }, []);

  const fetchUsersDropdown = async () => {
    try {
      const res = await getUsersDropdown("ADMIN");
      if (res?.status === 200) {
        setUsers(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch users:", err);
    }
  };

  useEffect(() => {
    fetchUsersDropdown();
  }, []);

  const getSearchData = (value, name) => {
    setSearchData((prev) => ({ ...prev, [name]: value }));
  };

  const fetchClaims = async () => {
    setLoading(true);
    try {
      const query: any = {
        skip: (page - 1) * pageSize,
        take: pageSize,
        sortBy: "createdAt",
        sortOrder: "desc",
        ...scopeParams, // follows the header hospital switcher
      };

      if (searchData.debouncedSearchTerm) {
      query.patientName = searchData.debouncedSearchTerm;
      query.hospitalName = searchData.debouncedSearchTerm;
      query.refNumber = searchData.debouncedSearchTerm;
      }
      if (searchData.insuranceCompany) query.insuranceCompany = searchData.insuranceCompany;
      if (searchData.selectedStatuses.length > 0) {
        query.status = searchData.selectedStatuses.join(",");
      }
      if (searchData.selectedDate) {
        query.createdFrom = format(
          new Date(searchData.selectedDate),
          "yyyy-MM-dd"
        );
      }

      const res = await getClaimsByParams(query);
      if (res?.status === 200) {
        setClaims(res.data.data);
        setTotalItems(res.data.total ?? 0);
        // setTotal(Math.ceil(res.data.total / pageSize));
        setTotal(Math.max(1, Math.ceil(res.data.total / pageSize)));

      }
    } catch (err) {
      console.error("Failed to fetch claims:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (patientNameFromQuery) {
      setSearchData((prev) => ({
        ...prev,
        debouncedSearchTerm: patientNameFromQuery,
      }));
    }
  }, [patientNameFromQuery]);

  // the cards follow the header hospital switcher
  useEffect(() => {
    if (!hospitalReady) return;
    getClaimsSummary(hospitalId).then(setSummary).catch((err) => console.error("Failed to fetch summary:", err));
  }, [hospitalId, hospitalReady]);

  useResetPageOnHospitalChange(setPage);

  useEffect(() => {
    if (hospitalReady) fetchClaims();
  }, [page, pageSize, searchData, hospitalId, hospitalReady]);

  // ✅ FIX: batch comment fetching
  useEffect(() => {
    if (!loggedInUserRole || claims.length === 0) return;

    const fetchAllComments = async () => {
      try {
        const results = await Promise.all(
          claims.map((claim) =>
            getComments({
              insuranceRequestId: claim.id,
            })
          )
        );

        const newMap = {};

        results.forEach((res, index) => {
          if (res?.status === 200) {
            const unread = res.data.filter((item) => {
              if (loggedInUserRole === "HOSPITAL") {
                return !item.isRead && item?.creator?.role !== "HOSPITAL";
              }
              return !item.isRead && item?.creator?.role === "HOSPITAL";
            });

            newMap[claims[index].id] = unread.length;
          }
        });

        setCommentsCountMap(newMap);
      } catch (err) {
        console.error("Comments fetch error:", err);
      }
    };

    fetchAllComments();
  }, [claims, loggedInUserRole]);

  const handleDeleteClaim = (id: string) => {
    setSelectedId(id);
    setOpenDeleteDialog(true);
  };

  const confirmDelete = async () => {
    setOpenDeleteDialog(false);
    const res = await deleteClaims(selectedId);
    if (res?.status === 200) fetchClaims();
  };

  // ✅ CRITICAL: prevent hydration mismatch — keep the sidebar on screen meanwhile so the page doesn't blank out
  if (!mounted) return <div />;

  return (
    <>
      {loading && <LoadingOverlay />}
      <div>
        <div className="px-4 pt-4 md:px-5 md:pt-5">
          <ClaimsSummaryCards summary={summary} />
        </div>
        <DataTable
          data={claims}
          page={page}
          setPage={setPage}
          total={total}
          totalItems={totalItems}
          pageSize={pageSize}
          sortByClaim={() => {}}
          handleDeleteClaim={handleDeleteClaim}
          getSearchData={getSearchData}
          initialSearchTerm={patientNameFromQuery}
          roles={roles}
          setClaims={setClaims}
          users={users}
          commentsCountMap={commentsCountMap}
        />

        <DeletePopup
          open={openDeleteDialog}
          onOpenChange={setOpenDeleteDialog}
          onConfirm={confirmDelete}
          title="Do you want to delete this Claim?"
          confirmText="Delete"
          cancelText="Cancel"
        />
      </div>
    </>
  );
}
