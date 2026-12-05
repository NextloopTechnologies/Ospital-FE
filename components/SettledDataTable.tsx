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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip";
import { DatePicker } from "@/components/DatePicker";
import { useRouter } from "next/navigation";
import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  Copy,
  EllipsisVertical,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { MultiSelect } from "./MultiSelect";
import Link from "next/link";
import { statusOptions } from "@/constants/menu";
import DeletePopup from "./DeletePopup";
import { StatusType } from "@/types/claims";
import { format } from "date-fns";
import { STATUS_LABELS, filterTabsByData, statusMaxIndexMap } from "@/lib/utils";
import { UserRole } from "@/types/comments";
import { getClaimsById } from "@/services/claims";
import { StatusPill } from "@/components/StatusPill";
import { TablePagination } from "@/components/TablePagination";
import { SearchInput } from "@/components/SearchInput";
import { ROW_ICON_BUTTON } from "@/lib/tableStyles";


const allTabLabels = [
  "Details", "Comments/History", "Queried",
  "Enhancement", "Discharge", "Settlement",
];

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
  assignee?: { id?: string; name?: string };
  patient: {
    id?: string;
    name?: string;
    hospital: { id?: string; name?: string };
  };
  totalBill?: string;
  totalApproval?: string;
  settlementAmount?: string;
  tds?: string;
  deduction?: string;
  updatedSettlementDate?: string;
  settlementDate?: string;
};

export function SettledDataTable({
  data,
  sortByClaim,
  page,
  setPage,
  total,
  handleDeleteClaim,
  getSearchData,
  initialSearchTerm = "",
  roles,
  totalItems,
  pageSize = 10,
}: {
  /** total number of settled claims, for the "Showing 1–8 of N" footer */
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
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const router = useRouter();

  useEffect(() => {
    if (initialSearchTerm) {
      setSearchTerm(initialSearchTerm);
      setDebouncedSearchTerm(initialSearchTerm);
      getSearchData(initialSearchTerm, "debouncedSearchTerm");
    }
  }, [initialSearchTerm]);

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

  const totalPages = Math.ceil(total);

  //  Same thStyle as DataTable
  const thStyle = {
    position: "sticky" as const,
    top: 0,
    backgroundColor: "var(--brand-primary)",
    color: "white",
    zIndex: 10,
  };

  const getSettlementTabIndex = async (refNumber: string) => {
    try {
      const res = await getClaimsById(refNumber);
      if (res?.status !== 200) return 5;
      const claimData = res.data;
      const maxIndex = statusMaxIndexMap[claimData?.status] ?? allTabLabels.length - 1;
      const visibleTabs = filterTabsByData(
        allTabLabels.slice(0, maxIndex + 1),
        claimData
      );
      return visibleTabs.findIndex((label) => label === "Settlement");
    } catch {
      return 5;
    }
  };

  return (
    <div className="p-4 md:p-5">
      {/* Top bar */}
      <div className="flex flex-wrap gap-3 justify-between items-center mb-4">
        <SearchInput value={searchTerm} onChange={setSearchTerm} placeholder="Search patient, claim ID or payer…" />
        <Button
          onClick={() => router.push("/newClaim")}
          className="bg-[var(--brand-primary)] hover:bg-[var(--brand-primary)]/90 text-white rounded-lg cursor-pointer"
        >
          <Plus className="mr-1 h-4 w-4" /> New Claim
        </Button>
      </div>

      {/* Table container, same look as the claims table */}
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="min-w-full border-collapse">
          <thead>
            <tr>
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Patient Name</th>
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Claim ID</th>
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Hospital Name</th>
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Description</th>
              {(!roles?.includes(UserRole.ADMIN) || !roles?.includes(UserRole.SUPER_ADMIN)) && (
                <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Status</th>
              )}
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Updated Date</th>
              {/* <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Dr. Name</th> */}
              {/* <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Pre-Auth Status</th> */}
              {(roles?.includes(UserRole.ADMIN) || roles?.includes(UserRole.SUPER_ADMIN)) && (
                <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Assignee</th> 
              )}
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Total Bill</th>
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Total Approval</th>
              <th style={thStyle} className="border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap">Total Settled Amount</th>
              <th style={thStyle} className="border-b py-3 px-2.5 text-center text-sm font-semibold whitespace-nowrap">Action</th>
            </tr>
          </thead>
          <tbody className="bg-white">
            {data?.length
              ? data.map((row, index) => (
                  <tr key={index + "_" + row?.patient?.name} className="hover:bg-gray-50">
                    <td className="border-b py-3 px-2.5 text-sm">{row?.patient?.name}</td>
                    <td className="border-b py-3 px-2.5 text-sm">{row?.refNumber}</td>
                    <td className="border-b py-3 px-2.5 text-sm">{row?.patient?.hospital?.name}</td>
                    <TooltipProvider>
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
                    </TooltipProvider>
                    {(!roles?.includes(UserRole.ADMIN) || !roles?.includes(UserRole.SUPER_ADMIN)) && (
                      <td className="border-b py-3 px-2.5 text-sm whitespace-nowrap"><StatusPill status={row.status} /></td>
                    )}
                    <td className="border-b py-3 px-2.5 text-sm whitespace-nowrap">
                      {format(new Date(row?.updatedSettlementDate), "yyyy/MM/dd")}
                    </td>
                    {/* <td className="border-b py-3 px-2.5 text-sm">{row?.doctorName}</td> */}
                    {/* <td className="border-b py-3 px-2.5 text-sm">{row?.isPreAuth ? "True" : "False"}</td> */}
                    {(roles?.includes(UserRole.ADMIN) || roles?.includes(UserRole.SUPER_ADMIN)) && (
                      <td className="border-b py-3 px-2.5 text-sm">{row?.assignee?.name || "---"}</td>
                    )}
                    <td className="border-b py-3 px-2.5 text-sm">{row?.totalBill}</td>
                    <td className="border-b py-3 px-2.5 text-sm">{row?.totalApproval}</td>
                    <td className="border-b py-3 px-2.5 text-sm">{row?.settlementAmount}</td>
                    <td className="border-b py-3 px-2.5 text-sm">
                      <div className="flex gap-2 text-muted-foreground items-center justify-center">
                        {!roles?.includes(UserRole.ADMIN) && (
                          <Link href={`/newClaim/${row?.refNumber}`} aria-label={`Edit claim ${row?.refNumber}`} className={ROW_ICON_BUTTON}>
                            <Pencil className="w-4 h-4 hover:text-green-600 cursor-pointer" />
                          </Link>
                        )}
                        {row?.status !== StatusType.DRAFT && (
                          roles?.includes(UserRole.ADMIN) ? (
                            <button
                              aria-label={`View claim ${row?.refNumber}`}
                              className={ROW_ICON_BUTTON}
                              onClick={async () => {
                                const tabIndex = await getSettlementTabIndex(row?.refNumber);
                                router.push(`/claims/${row?.refNumber}?showStatus=true&tab=${tabIndex}`);
                              }}
                            >
                              <Eye className="w-4 h-4 hover:text-blue-600 cursor-pointer" />
                            </button>
                          ) : (
                            <Link href={`/claims/${row?.refNumber}`} aria-label={`View claim ${row?.refNumber}`} className={ROW_ICON_BUTTON}>
                              <Eye className="w-4 h-4 hover:text-blue-600 cursor-pointer" />
                            </Link>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              : null}
          </tbody>
        </table>
        {data?.length === 0 && (
          <div className="text-center w-full flex justify-center items-center py-16">
            No record found
          </div>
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
        noun="settlements"
      />
    </div>
  );
}