"use client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/DatePicker";
import { useRouter } from "next/navigation";
import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  Copy,
  EllipsisVertical,
  Download,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CLAIM_SEARCH_PLACEHOLDER, noClaimText } from "@/lib/claimSearch";
import { MultiSelect } from "./MultiSelect";
import Link from "next/link";
import { INSURANCE_COMPANIES, statusOptions } from "@/constants/menu";
import { StatusPill } from "@/components/StatusPill";
import { TH_STYLE } from "@/lib/tableStyles";
import { TablePagination } from "@/components/TablePagination";
import { SearchInput } from "@/components/SearchInput";
import { FilterSelect } from "@/components/FilterSelect";
import DeletePopup from "./DeletePopup";
import { StatusType } from "@/types/claims";
import { format } from "date-fns";
import { STATUS_LABELS } from "@/lib/utils";
import AssigneeDropdown from "./AssigneeDropdown";
import { UserRole } from "@/types/comments";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip";
import { markCommentsAsRead } from "@/services/comments";
import { exportClaimsToExcel } from "@/lib/exportExcel";
import { singleActionRow } from "@/lib/rowAction";
type User = {
  id: number;
  patientName: string;
  status: string;
  doctor: string;
  createdDate: string;
  description: string;
  claimId: string;
  preAuthStatus: string;
};
type DATA = {
  id?: number;
  patientName?: string;
  status?: string;
  doctorName?: string;
  createdAt: string;
  updatedAt:string;
  description?: string;
  claimId: string;
  refNumber?: string;
  isPreAuth: string;
  tpaName?: string;
  insuranceCompany?: string;
  assignee?: { id: string };
  patient: {
    id?: string;
    name?: string;
    hospital?: {
      id: string;
      name: string;
    };
  };
  commentsCountMap: { [key: string]: number };
  dateOfAdmission?: string;
  dateOfDischarge?: string;
  diagnosis?: string;
  provisioalAmount?:string;
};
export const eyeTap = async (roles: string[], refNumber: Number) => {
  try {
    const response = await markCommentsAsRead(refNumber);
    return response.data;
  } catch (error) {
    console.error("Failed to mark comments as read:", error);
  }
 
};

export function DataTable({
  data,
  sortByClaim,
  page,
  setPage,
  total,
  handleDeleteClaim,
  getSearchData,
  initialSearchTerm = "",
  roles,
  setClaims,
  users,
  commentsCountMap,
  totalItems,
  pageSize = 10,
  loading = false,
  searchResult,
}: {
  loading?: boolean;
  /** the term the rows answer, and the claim whose number is exactly that term */
  searchResult?: { term: string; exact: DATA | null };
  /** total number of claims, for the "Showing 1–8 of N" footer */
  totalItems?: number;
  pageSize?: number;
  roles?: string[];
  data: DATA[];
  sortByClaim: any;
  page: number;
  setPage: any;
  total: number;
  handleDeleteClaim: any;
  getSearchData: (value?: string[] | string | Date, name?: string) => void;
  initialSearchTerm?: string;
  setClaims?: any;
  users?: { id?: string; name?: string; role?: string }[];
  commentsCountMap: { [key: string]: number };
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedPayer, setSelectedPayer] = useState("");
  const router = useRouter();
  const [isClaimAssigned, setIsClaimAssigned] = useState<boolean>(false);
  // hospitals and admins work a claim from Edit (form + chat + workflow); managers and super-admins use View
  const canEditClaims = roles?.includes(UserRole.HOSPITAL) || roles?.includes(UserRole.ADMIN);
  const [assignedClaimRefNumber, setAssignedClaimRefNumber] = useState<string>("");

  // opening a claim shows its chat, so its comments are marked read first (not for drafts)
  const openClaimForEdit = async (row: any) => {
    if (row?.status !== StatusType.DRAFT) await eyeTap(roles, row?.id);
    router.push(`/newClaim/${row?.refNumber}`);
  };
  const openClaimForView = async (row: any, stillWanted: () => boolean = () => true) => {
    await eyeTap(roles, row?.id);
    if (!stillWanted()) return;
    router.push(`/claims/${encodeURIComponent(row?.refNumber)}/detail`); // the Claim Detail page
  };
  const canViewClaim = (row: any) =>
    row?.status !== StatusType.DRAFT &&
    !canEditClaims &&
    (row.assignee !== null || (isClaimAssigned && assignedClaimRefNumber === row.refNumber));
  // a row opens its claim when that is its only action; a lone delete (draft) never runs from a row click
  const rowOpenAction = (row: any) => {
    const actionCount = [canEditClaims, row?.status === StatusType.DRAFT, canViewClaim(row)].filter(Boolean).length;
    if (actionCount !== 1) return null;
    if (canEditClaims) return () => openClaimForEdit(row);
    if (canViewClaim(row)) return () => openClaimForView(row);
    return null;
  };

  const [currentTime, setCurrentTime] = useState(Date.now());
  const TAT_MINUTES = 10;

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // useEffect(() => {
  //   if (!data || data.length === 0) return;
    
  //   // Get alerted from localStorage
  //   const storedAlerted = localStorage.getItem("tat_alerted_claims");
  //   const alertedClaims = storedAlerted ? JSON.parse(storedAlerted) : [];
    
  //   let hasNewAlerts = false;
    
  //   data.forEach((claim: any) => {
  //     // Skip if settled or missing updatedAt
  //     if (claim.status === StatusType.SETTLED || !claim.updatedAt) return;

  //     const cacheKey = `${claim.refNumber}_${new Date(claim.updatedAt).getTime()}`;
  //     if (alertedClaims.includes(cacheKey)) return;
      
  //     const updatedTime = new Date(claim.updatedAt).getTime();
  //     const expiryTime = updatedTime + TAT_MINUTES * 60 * 1000;
      
  //     if (currentTime >= expiryTime) {
  //       // Create system notification
  //       createNotification({
  //         title: "TAT Breach",
  //         message: `Claim #${claim.refNumber} has expired due to TAT breach`,
  //         roles: ["SUPER_ADMIN"],
  //       }).catch((err) => console.error("Failed to send TAT breach notification", err));

  //       alertedClaims.push(cacheKey);
  //       hasNewAlerts = true;
  //     }
  //   });

  //   if (hasNewAlerts) {
  //     localStorage.setItem("tat_alerted_claims", JSON.stringify(alertedClaims));
  //   }
  // }, [currentTime, data]);

  // const getTATStatus = (status: string, updatedAt: string) => {
  //   if (status === StatusType.SETTLED) {
  //     return { text: "-", color: "bg-gray-200 text-gray-600" };
  //   }
  //   if (!updatedAt) return { text: "-", color: "bg-gray-100 text-gray-800" };
    
  //   const updatedTime = new Date(updatedAt).getTime();
  //   const expiryTime = updatedTime + TAT_MINUTES * 60 * 1000;
  //   const diff = expiryTime - currentTime;
    
  //   if (diff <= 0) {
  //     return { text: "Expired", color: "bg-gray-200 text-gray-600" };
  //   }
    
  //   const minutes = Math.floor(diff / 1000 / 60);
  //   const seconds = Math.floor((diff / 1000) % 60);
  //   const formatted = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    
  //   if (minutes >= 5) {
  //     return { text: formatted, color: "bg-green-100 text-green-800 border border-green-200" };
  //   } else if (minutes >= 1) {
  //     return { text: formatted, color: "bg-yellow-100 text-yellow-800 border border-yellow-200" };
  //   } else {
  //     return { text: formatted, color: "bg-red-100 text-red-800 border border-red-200 animate-pulse" };
  //   }
  // };
  const getTATStatus = (status: string, updatedAt: string) => {
  if (status === StatusType.SETTLED) {
    return { text: "Settled", color: "bg-green-100 text-green-800 border border-green-200" };
  }
  if (!updatedAt) return { text: "-", color: "bg-gray-100 text-gray-800" };

  const updatedTime = new Date(updatedAt).getTime();
  const expiryTime = updatedTime + TAT_MINUTES * 60 * 1000;
  const diff = expiryTime - currentTime;

 if (diff <= 0) {
  const delayMs = Math.abs(diff);
  const totalSeconds = Math.floor(delayMs / 1000);
  const totalMinutes = Math.floor(totalSeconds / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  const totalDays = Math.floor(totalHours / 24);
  const totalMonths = Math.floor(totalDays / 30);
  const totalYears = Math.floor(totalMonths / 12);

  const seconds = totalSeconds % 60;
  const minutes = totalMinutes % 60;
  const hours = totalHours % 24;
  const days = totalDays % 30;
  const months = totalMonths % 12;

  let delayText = "";
  if (totalYears > 0) {
    delayText = `+${totalYears}y ${months}mo`;
  } else if (totalMonths > 0) {
    delayText = `+${totalMonths}mo ${days}d`;
  } else if (totalDays > 0) {
    delayText = `+${totalDays}d ${hours.toString().padStart(2, "0")}h`;
  } else if (totalHours > 0) {
    delayText = `+${totalHours}h ${minutes.toString().padStart(2, "0")}m`;
  } else {
    delayText = `+${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }

  return {
    text: delayText,
    color: "bg-red-100 text-red-800 border border-red-300 animate-pulse",
  };
}

  // Active countdown — yellow
  const minutes = Math.floor(diff / 1000 / 60);
  const seconds = Math.floor((diff / 1000) % 60);
  const formatted = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;

  return {
    text: formatted,
    color: "bg-yellow-100 text-yellow-800 border border-yellow-200",
  };
};

  const toggleStatus = (status: string) => {
    setSelectedStatuses((prev) =>
      prev.includes(status)
        ? prev.filter((item) => item !== status)
        : [...prev, status]
    );
  };

  useEffect(() => {
    if (initialSearchTerm) {
      setSearchTerm(initialSearchTerm);
      setDebouncedSearchTerm(initialSearchTerm);
      getSearchData(initialSearchTerm, "debouncedSearchTerm");
    }
  }, [initialSearchTerm]);

  useEffect(() => {
    if (selectedStatuses?.length >= 0) {
      setPage(1);
      getSearchData(selectedStatuses, "selectedStatuses");
    }
  }, [selectedStatuses]);

  useEffect(() => {
    setPage(1);
    getSearchData(selectedPayer, "insuranceCompany");
  }, [selectedPayer]);

  useEffect(() => {
    if (selectedDate || selectedDate == undefined) {
      setPage(1);
      getSearchData(selectedDate, "selectedDate");
    }
  }, [selectedDate]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
      setPage(1);
      getSearchData(searchTerm, "debouncedSearchTerm");
    }, 500);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // an exact claim number opens its claim, unless the box has changed since it was searched
  const typedTerm = useRef("");
  typedTerm.current = searchTerm.trim();
  useEffect(() => {
    if (!searchResult?.exact) return;
    const stillWanted = () => typedTerm.current === searchResult.term;
    if (stillWanted()) openClaimForView(searchResult.exact, stillWanted);
  }, [searchResult]);

  // "not found" is said only for the answer to what is in the box now, never while a search is on its way
  const notFound = !loading && !!searchResult?.term && searchResult.term === searchTerm.trim();

  const totalPages = Math.ceil(total);

  const thStyle = TH_STYLE;

  return (
    <div className="p-4 md:p-5">
      {/* Top bar */}
      <div className="flex flex-wrap gap-3 justify-between items-center mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder={CLAIM_SEARCH_PLACEHOLDER}
          />
          <MultiSelect
            mode="multi"
            selectedStatuses={selectedStatuses}
            status={statusOptions}
            toggleStatus={toggleStatus}
            setSelectedStatuses={setSelectedStatuses}
          />
          <FilterSelect
            value={selectedPayer}
            onChange={setSelectedPayer}
            options={INSURANCE_COMPANIES.map((name) => ({ value: name, label: name }))}
            allLabel="Payer: All"
            ariaLabel="Filter by payer"
          />
          <div>
            <DatePicker date={selectedDate} onChange={setSelectedDate} disableFuture />
            {selectedDate && (
              <span className="text-2xl ml-2 cursor-pointer" onClick={() => setSelectedDate(undefined)}>
                X
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-2 items-center">
          <Button
            onClick={() => router.push("/newClaim")}
            className="bg-primary hover:bg-primary/90 text-white rounded-lg cursor-pointer"
          >
            <Plus className="mr-1 h-4 w-4" /> New Claim
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Download Excel"
            title="Download Excel"
            onClick={() => exportClaimsToExcel(data)}
            className="rounded-lg cursor-pointer"
          >
            <Download className="h-4 w-4 text-gray-700" />
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="min-w-full border-collapse">
          <thead>
            <tr>
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">
                Patient Name
              </th>
              {(roles?.includes(UserRole.ADMIN) || roles?.includes(UserRole.SUPER_ADMIN)) && (
                <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">
                  Hospital Name
                </th>
              )}
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Claim ID</th>
              {/* <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Description</th> */}
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Status</th>
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">TAT Clock</th>
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Created Date</th>
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Updated Date</th>
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Admission Date</th>
              {/* <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Discharge Date</th> */}
              {/* <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Created Date</th> */}
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Diagnosis</th>
              {/* <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Provisional Amount</th> */}
              {/* <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Dr. Name</th> */}
              {/* <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Pre-Auth Status</th> */}
              {(roles?.includes(UserRole.ADMIN) || roles?.includes(UserRole.SUPER_ADMIN)) && (
                <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Assignee</th>
              )}
              <th style={thStyle} className="border-b py-3 px-2.5 text-center text-sm font-semibold whitespace-nowrap">Action</th>
           
            </tr>
          </thead>
          <tbody className="bg-white">
            {data?.length
              ? data.map((row, index) => (
                  <tr key={index} {...singleActionRow(rowOpenAction(row), "hover:bg-gray-50")}>
                    <td className="border-b py-3 px-2.5 text-sm font-semibold text-gray-900">{row?.patient.name}</td>
                    {(roles?.includes(UserRole.ADMIN) || roles?.includes(UserRole.SUPER_ADMIN)) && (
                      <td className="border-b py-3 px-2.5 text-sm">{row?.patient?.hospital?.name || "---"}</td>
                    )}
                    <td className="border-b py-3 px-2.5 text-sm">{row?.refNumber}</td>
                    {/* <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <td className="border-b py-3 px-2.5 text-sm min-w-[200px] cursor-pointer">
                            <span className="truncate block max-w-[200px]">
                              {row?.description?.length > 30
                                ? row?.description.slice(0, 30) + "..."
                                : row?.description}
                            </span>
                          </td>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs break-words">
                          {row?.description}
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider> */}
                    <td className="border-b py-3 px-2.5 text-sm whitespace-nowrap">
                      <StatusPill status={row.status} />
                    </td>
                    <td className="border-b py-3 px-2.5 text-sm whitespace-nowrap">
                      {(() => {
                        const tat = getTATStatus(row.status, row.updatedAt);
                        return (
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold inline-block w-16 text-center ${tat.color}`}>
                            {tat.text}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="border-b py-3 px-2.5 text-sm whitespace-nowrap">{format(new Date(row.createdAt), "yyyy/MM/dd")}</td>
                    <td className="border-b py-3 px-2.5 text-sm whitespace-nowrap">{format(new Date(row.updatedAt), "yyyy/MM/dd")}</td>
                    <td className="border-b py-3 px-2.5 text-sm whitespace-nowrap">{row?.dateOfAdmission ? format(new Date(row.dateOfAdmission), "yyyy/MM/dd") : "---"}</td>
                    {/* <td className="border-b py-3 px-2.5 text-sm whitespace-nowrap">{row?.dateOfDischarge ? format(new Date(row.dateOfDischarge), "yyyy/MM/dd") : "---"}</td> */}
                    {/* <td className="border-b py-3 px-2.5 text-sm whitespace-nowrap">{format(new Date(row.createdAt), "yyyy/MM/dd")}</td> */}
                    <td className="border-b py-3 px-2.5 text-sm whitespace-nowrap">{row?.diagnosis || "---"}</td>
                    {/* <td className="border-b py-3 px-2.5 text-sm whitespace-nowrap">{row?.provisionalAmount || "---"}</td> */}
                    {/* <td className="border-b py-3 px-2.5 text-sm">{row?.doctorName}</td> */}
                    {/* <td className="border-b py-3 px-2.5 text-sm">{row?.isPreAuth ? "True" : "False"}</td> */}
                    {(roles?.includes(UserRole.ADMIN) || roles?.includes(UserRole.SUPER_ADMIN)) && (
                      <td className="border-b py-3 px-2.5 text-sm">
                        <AssigneeDropdown
                          claimId={row?.refNumber}
                          currentAssignee={row?.assignee?.id}
                          users={users}
                          onUpdate={(id, newAssignee) => {
                          if (newAssignee) {
                            setIsClaimAssigned(true);
                            setAssignedClaimRefNumber(row.refNumber);
                          }
                          setClaims((prev) =>
                            prev.map((c) =>
                              c.refNumber === id  // ← use refNumber instead of c.id
                                ? { ...c, assignee: newAssignee, updatedAt: new Date().toISOString() }
                                : c
                            )
                          );
                        }}
                        />
                      </td>
                    )}
                    <td className="border-b py-3 px-2.5 text-sm">
                      <div className="flex gap-2 text-muted-foreground items-center justify-center">
                        {canEditClaims && (
                          <Link
                            href={`/newClaim/${row?.refNumber}`}
                            className="relative inline-flex rounded-md border p-1.5"
                            aria-label={`Edit claim ${row?.refNumber}`}
                            onClick={(event) => {
                              event.preventDefault();
                              openClaimForEdit(row);
                            }}
                          >
                            <Pencil className="w-4 h-4 hover:text-green-600 cursor-pointer" />
                            {row?.status !== StatusType.DRAFT && commentsCountMap[row?.id] > 0 && (
                              <span className="absolute top-0 right-0 bg-red-500 text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full">
                                {commentsCountMap[row?.id]}
                              </span>
                            )}
                          </Link>
                        )}
                        {row?.status == StatusType.DRAFT && (
                          <Trash2
                            onClick={() => handleDeleteClaim(row.refNumber)}
                            className="w-4 h-4 hover:text-red-600 cursor-pointer"
                          />
                        )}
                        {canViewClaim(row) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`View claim ${row?.refNumber}`}
                            className="relative size-8 rounded-md border"
                            onClick={() => openClaimForView(row)}
                          >
                            <Eye size={16} className="text-gray-700" />
                            {commentsCountMap[row?.id] > 0 && (
                              <span className="absolute top-0 right-0 bg-red-500 text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full">
                                {commentsCountMap[row?.id]}
                              </span>
                            )}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              : null}
          </tbody>
        </table>
        {data?.length == 0 && (
          notFound ? (
            <div role="status" className="w-full break-all px-6 py-16 text-center text-base font-bold text-foreground">
              {noClaimText(searchResult!.term)}
            </div>
          ) : (
            <div className="text-center w-full flex justify-center items-center py-16">
              {loading ? "Searching…" : "No record found"}
            </div>
          )
        )}
      </div>

      {/* Pagination */}
      <TablePagination
        page={page}
        totalPages={totalPages}
        setPage={setPage}
        totalItems={totalItems}
        pageSize={pageSize}
        shown={data?.length ?? 0}
      />
    </div>
  );
}