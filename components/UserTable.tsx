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
import { SearchInput } from "@/components/SearchInput";
import { TablePagination } from "@/components/TablePagination";
import { ROW_ICON_BUTTON } from "@/lib/tableStyles";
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
import { STATUS_LABELS } from "@/lib/utils";
import { UserRole } from "@/types/comments";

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
const Role = {
  ADMIN: "Admin",
  SUPER_ADMIN: "Super Admin",
  HOSPITAL: "Hospital",
  HOSPITAL_MANAGER: "Hospital Manager",
};

type DATA = {
  id?: string;
  name?: string;
  email?: string;
  address?: string;
  hospital?: {
    id?: string;
    name?: string;
  };
  role: string;
};

export function UserTable({
  data,
  sortByClaim,
  page,
  setPage,
  total,
  handleDeleteClaim,
  getSearchData,
  initialSearchTerm = "",
  roles,
  handlegetUser,
  setOpenDialog,
}: {
  roles?: string[];
  data: DATA[];
  sortByClaim: any;
  page: number;
  setPage: any;
  total: number;
  handleDeleteClaim?: any;
  getSearchData?: (value?: string[] | string | Date, name?: string) => void;
  initialSearchTerm?: string;
  handlegetUser?: (id?: string) => void;
  setOpenDialog?: any;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const router = useRouter();

  const totalPages = Math.ceil(total);

  useEffect(() => {
    if (selectedDate) {
      getSearchData(selectedDate, "selectedDate");
    }
  }, [selectedDate]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
      setPage(1);
      getSearchData(searchTerm, "debouncedSearchTerm");
    }, 500); // 500ms debounce

    return () => {
      clearTimeout(handler); // Cleanup if user keeps typing
    };
  }, [searchTerm]);

  return (
    <div className="p-4 md:p-5">
      {/* Top bar */}

      <div className="flex flex-wrap gap-3 justify-between items-center mb-4">
        <SearchInput value={searchTerm} onChange={setSearchTerm} />
        <Button
          onClick={() => setOpenDialog(true)}
          className="bg-[var(--brand-primary)] hover:bg-[var(--brand-primary)]/90 text-white rounded-lg cursor-pointer"
        >
          <Plus className="mr-1 h-4 w-4" /> Create User
        </Button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <div className="overflow-x-auto rounded-xl border bg-white">
          <Table className="min-w-full ">
            <TableHeader className="text-red-400  w-full">
              <TableRow className="bg-white text-[#FBBC05]">
                {/* <div className="rounded-md border  w-20"> */}
                {/* <TableHead className="text-[#FBBC05] border p-3">S No.</TableHead> */}
                <TableHead className="text-white bg-[var(--brand-primary)] border-b p-3">
                  Name
                </TableHead>
                <TableHead className="text-white bg-[var(--brand-primary)] border-b p-3">
                  Email
                </TableHead>
                {roles.includes(UserRole.HOSPITAL) && (
                  <TableHead className="text-white bg-[var(--brand-primary)] border-b p-3 ">
                    Address
                  </TableHead>
                )}{" "}
                {roles.includes(UserRole.HOSPITAL_MANAGER) && (
                  <TableHead className="text-white bg-[var(--brand-primary)] border-b p-3 ">
                    Hospital Name
                  </TableHead>
                )}
                <TableHead className="text-white bg-[var(--brand-primary)] border-b p-3 ">
                  Role
                </TableHead>
                <TableHead className="text-center text-white bg-[var(--brand-primary)] border-b p-3">
                  Action
                </TableHead>
                {/* </div> */}
              </TableRow>
            </TableHeader>
            {/* <br /> */}
            <div className="mb-2 block"></div>
            <TableBody className="bg-white">
              {data?.length
                ? data?.map((row, index) => (
                  <TableRow key={index + "_" + row?.name} className="">
                    {/* <TableCell className=" border p-3">{row.id}</TableCell> */}

                    <TableCell className=" border-b p-3">{row?.name}</TableCell>
                    <TableCell className=" border-b p-3 md:w-32 min-w-[120px]">
                      {row?.email}
                    </TableCell>
                    {roles.includes(UserRole.HOSPITAL) && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <TableCell className="border-b p-3 md:w-48 min-w-[200px] cursor-pointer">
                              <span className="truncate block max-w-[190px] ">
                                {row?.address?.length > 30
                                  ? row?.address.slice(0, 30) + "..."
                                  : row?.address}
                              </span>
                            </TableCell>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs break-words">
                            {row?.address}
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}

                    {roles.includes(UserRole.HOSPITAL_MANAGER) && (
                      <TableCell className=" border-b p-3 md:w-48 min-w-[250px] ">
                        {row?.hospital?.name}
                      </TableCell>
                    )}

                    <TableCell className=" border-b p-3 md:w-48 min-w-[250px] ">
                      {Role[row?.role]}
                    </TableCell>

                    <TableCell className=" border-b p-3">
                      <div className="flex gap-2 justify-start text-muted-foreground">
                        {/* <Eye
                            className="w-4 h-4 hover:text-blue-600 cursor-pointer"
                          /> */}
                        {/* <Link href={`/user/${row?.id}`}> */}
                        <button
                          type="button"
                          aria-label={`Edit user ${row?.name}`}
                          onClick={() => handlegetUser(row?.id)}
                          className={ROW_ICON_BUTTON}
                        >
                          <Pencil className="w-4 h-4 hover:text-green-600" />
                        </button>
                        {/* </Link> */}
                        {Role[row?.role] !== "Super Admin" && (
                          <button
                            type="button"
                            aria-label={`Delete user ${row?.name}`}
                            onClick={() => handleDeleteClaim(row.id)}
                            className={ROW_ICON_BUTTON}
                          >
                            <Trash2 className="w-4 h-4 hover:text-red-600" />
                          </button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
                : ""}
            </TableBody>
          </Table>
          {data?.length == 0 ? (
            <div className="text-center w-full flex justify-center items-center py-16">
              No record found
            </div>
          ) : (
            ""
          )}
        </div>
        <TablePagination page={page} totalPages={totalPages} setPage={setPage} />
      </div>
    </div>
  );
}
