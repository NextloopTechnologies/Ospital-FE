import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState, useEffect } from "react";
import { bulkDeleteFiles, uploadManyFiles } from "@/services/files";
import { appendUploads, asArray, collectDocuments, groupDocuments, hasMissingRemarks, removeFromSlot, setRemark } from "@/lib/claimDocuments";

const QUERY_DOC_TYPES = ["EXCEL_REPORT", "ICP", "CURRENT_INVESTIGATION", "OTHER"];
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import FileDrag from "./FileDrag";
import { createClaims, updateClaims } from "@/services/claims";
import { ParamValue } from "next/dist/server/request/params";
import LoadingOverlay from "./LoadingOverlay";
import { createEnhancements } from "@/services/enhancement";
import { createQuery, updateQuery } from "@/services/query";
import { DialogClose } from "@radix-ui/react-dialog";
import { StatusType } from "@/types/claims";
import { toast } from "sonner";
import { announceAction } from "@/lib/notificationAlerts";
interface CreateEnhancementPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit?: (data: { name: string; age: number; image?: string }) => void;
  defaultData?: { name: string; age: number; image?: string; url?: string };
  isEditMode?: boolean;
  selectedTab: string;
  data?: any;
  claimId: ParamValue;
  selectedQuery: any;
  updateClaimStatusAfterModalSuccess?: (status: StatusType) => Promise<void>;
  setModalProcessingStatus?: (value: "") => void;
  fetchClaimsById: any;
  setSelectedQuery: any;
}

export default function CreateQueryPopup({
  open,
  onOpenChange,
  onSubmit,
  defaultData,
  isEditMode = false,
  selectedTab,
  data,
  claimId,
  selectedQuery,
  updateClaimStatusAfterModalSuccess,
  setModalProcessingStatus,
  fetchClaimsById,
  setSelectedQuery,
}: CreateEnhancementPopupProps) {
  const [loading, setLoading] = useState(false);
  const [queryInputs, setQueryInputs] = useState<any>({
    doctorName: "Dr. ",
    status: StatusType.QUERIED,
    OTHER: "",
    ICP: "",
    notes: "",
    EXCEL_REPORT: "",
    CURRENT_INVESTIGATION: "",
  });
  useEffect(() => {
    if (!selectedQuery) {
      setQueryInputs({
        doctorName: "Dr. ",
        status: StatusType.QUERIED,
        OTHER: "",
        ICP: "",
        notes: "",
        EXCEL_REPORT: "",
        CURRENT_INVESTIGATION: "",
      });
    } else {
      const documentMap = groupDocuments(selectedQuery?.documents, QUERY_DOC_TYPES);

      setQueryInputs({
        notes: selectedQuery?.notes,
        OTHER: documentMap.OTHER,
        ICP: documentMap.ICP,
        EXCEL_REPORT: documentMap.EXCEL_REPORT,
        CURRENT_INVESTIGATION: documentMap.CURRENT_INVESTIGATION,

        //   CURRENT_INVESTIGATION: documentMap.CURRENT_INVESTIGATION || "",
        //   PAST_INVESTIGATION: documentMap.PAST_INVESTIGATION || "",
        //   SETTLEMENT_LETTER: documentMap.SETTLEMENT_LETTER || "",
      });
    }
  }, [selectedQuery]);

  const handleSelectChange = (value: string | boolean, name: string) => {
    setQueryInputs((prev) => {
      return {
        ...prev,
        [name]: value,
      };
    });
  };

  const handleFileChange = async (value, name, multiple) => {
    if (name === "remove") {
      try {
        setLoading(true);
        await bulkDeleteFiles([value.fileName]);
        setQueryInputs((prev) => removeFromSlot(prev, value));
        toast.success("File removed successfully");
      } catch (error) {
        console.error("Bulk delete failed:", error);
        toast.error("Failed to remove file");
      } finally {
        setLoading(false);
      }
      return;
    }

    const files: File[] = Array.from(value);
    if (!files.length) return;
    try {
      setLoading(true);
      const uploaded = await uploadManyFiles(files, "claims");
      setQueryInputs((prev) => appendUploads(prev, name, uploaded, files));
      toast.success(files.length > 1 ? "Files uploaded successfully" : "File uploaded successfully");
    } catch (error) {
      console.error("Upload failed:", error);
      toast.error(files.length > 1 ? "Failed to upload files" : "Failed to upload file");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateQuery = async () => {

    if (hasMissingRemarks(queryInputs, QUERY_DOC_TYPES)) {
      toast.error("Please add a note for all miscellaneous documents.");
      return;
    }
    try {
      const {
        OTHER,
        ICP,
        insuranceRequestId,
        status,
        numberOfDays,
        CURRENT_INVESTIGATION,
        EXCEL_REPORT,
        doctorName,
        ...others
      } = queryInputs;

      const documents = collectDocuments(queryInputs, QUERY_DOC_TYPES);

      const payload = {
        ...others,
        insuranceRequestId: claimId,
        documents,
      };
      setLoading(true);

      if (selectedQuery?.id) {
        const res = await updateQuery(payload, selectedQuery?.id);
        if (res?.status == 200) {
          await updateClaimStatusAfterModalSuccess(StatusType.QUERIED);
          onOpenChange(!open);
          setSelectedQuery(null);
          void announceAction("Query updated!");
        }
      } else {
        const res = await createQuery(payload);
        if (res?.status == 201) {
          await updateClaimStatusAfterModalSuccess(StatusType.QUERIED);
          setModalProcessingStatus?.("");
          onOpenChange(!open);
          setSelectedQuery(null);
          void announceAction("Query created!");
        }
      }
    } catch (error) {
      toast.error("Failed to save query!");
      console.error("Upload error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = (isOpen: boolean) => {
    if (!isOpen) {
      setSelectedQuery(null);
    }
    setModalProcessingStatus?.("")
    onOpenChange(isOpen);
  };
  return (
    <>
      {loading && <LoadingOverlay />}
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="min-w-5xl max-w-md text-center  p-8 rounded-lg ">
          <DialogHeader>
            <DialogTitle>
              {isEditMode ? `Edit ${selectedTab}` : `Create ${selectedTab}`}
            </DialogTitle>
          </DialogHeader>
          <div className="realtive  w-full h-[calc(100vh-250px)] overflow-y-auto">
            <div className="bg-white  w-full  mx-auto mt-4">
              <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
                {/* <Input
                  placeholder="Doctor Name"
                  className="pl-2 w-full bg-primary-tint text-sm font-semibold text-black "
                  value={queryInputs.doctorName}
                  onChange={(e) =>
                    handleSelectChange(e.target.value, "doctorName")
                  }
                /> */}

                {/* <Input
                  type="number"
                  placeholder="Number of Days"
                  className="pl-2 w-full bg-primary-tint text-sm font-semibold text-black "
                  value={queryInputs.numberOfDays}
                  onChange={(e) =>
                    handleSelectChange(e.target.value, "numberOfDays")
                  }
                /> */}
              </div>

              <div className="my-4">
                <textarea
                  value={queryInputs.notes}
                  onChange={(e) => handleSelectChange(e.target.value, "notes")}
                  placeholder="Description"
                  className="bg-primary-tint pl-2 text-sm font-semibold text-black  min-h-[100px] outline-blue-300  focus:outline-border w-full"
                />
              </div>

              {/* Upload Fields */}

              <FileDrag
                title={"Excel Report"}
                multiple
                remarks={false}
                onChange={handleFileChange}
                name={"EXCEL_REPORT"}
                claimInputs={asArray(queryInputs?.EXCEL_REPORT)}
              />

              <FileDrag
                title={"ICP"}
                multiple
                remarks={false}
                onChange={handleFileChange}
                name={"ICP"}
                claimInputs={asArray(queryInputs?.ICP)}
              />
              <FileDrag
                title={"Investigation"}
                multiple
                remarks={false}
                onChange={handleFileChange}
                name={"CURRENT_INVESTIGATION"}
                claimInputs={asArray(queryInputs?.CURRENT_INVESTIGATION)}
              />

              <FileDrag
                title={"Miscellaneous Documents"}
                multiple={true}
                onChange={handleFileChange}
                name={"OTHER"}
                onRemarkChange={(fileName, remark) => setQueryInputs((prev) => setRemark(prev, "OTHER", fileName, remark))}
                claimInputs={asArray(queryInputs?.OTHER)}
              />

              {/* Action Buttons */}
              <div className="mt-6 flex justify-end space-x-4 absolute bottom-5 right-5">
                <DialogClose asChild>
                  <Button
                    // onClick={handleClose}
                    className="text-primary"
                    variant="outline"
                  >
                    Cancel
                  </Button>
                </DialogClose>

                <Button
                  onClick={handleCreateQuery}
                  className="bg-primary  px-4"
                >
                  {isEditMode
                    ? `Update ${selectedTab}`
                    : `Create ${selectedTab}`}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
