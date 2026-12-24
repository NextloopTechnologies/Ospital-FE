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
import { DatePicker } from "@/components/DatePicker";
import { bulkDeleteFiles, uploadManyFiles } from "@/services/files";
import { appendUploads, removeFromSlot, toApiDocument } from "@/lib/claimDocuments";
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
import { StatusType } from "@/types/claims";
import { toast } from "sonner";
import { DatePicker2 } from "./DatePicker2";
import { announceAction } from "@/lib/notificationAlerts";
interface CreateSettlementPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit?: (data: { name: string; age: number; image?: string }) => void;
  defaultData?: { name: string; age: number; image?: string; url?: string };
  isEditMode?: boolean;
  selectedTab: string;
  data?: any;
  claimId: ParamValue;
  updateClaimStatusAfterModalSuccess?: (status: StatusType) => Promise<void>;
  setModalProcessingStatus?: (value: "") => void;
  fetchClaimsById: any;
}

export default function CreateDischargePopup({
  open,
  onOpenChange,
  onSubmit,
  defaultData,
  isEditMode = false,
  selectedTab,
  data,
  claimId,
  updateClaimStatusAfterModalSuccess,
  setModalProcessingStatus,
  fetchClaimsById
}: CreateSettlementPopupProps) {
  const [loading, setLoading] = useState(false);
  const [claimInputs, setClaimInputs] = useState<any>({
    isPreAuth: false,
    patientId: "",
    doctorName: "Dr. ",
    tpaName: "",
    insuranceCompany: "",
    status: StatusType.DISCHARGE_INITIATED,
    description: "",
    preAuth: "",
    OTHER: "",
    additionalNotes: "",
    PAST_INVESTIGATION: "",
    CURRENT_INVESTIGATION: "",
    CLINIC_PAPER: "",
    ICP: "",
    SETTLEMENT_LETTER: "",
    DISCHARGE_OTHER: [],
    dischargeSummary: "",
    dateOfDischarge: "",
  });
  useEffect(() => {
    if (!data) return;

    const documentMap = data.documents.reduce((acc, doc) => {
      //  Handle both OTHER and DISCHARGE_OTHER as arrays
      if (doc.type === "OTHER" || doc.type === "DISCHARGE_OTHER") {
        acc[doc.type] = acc[doc.type] || [];
        acc[doc.type].push({
          id: doc.id,
          fileName: doc.fileName,
          type: doc.type,
          remark: doc.remark,
          url: doc.url,
        });
      } else {
        acc[doc.type] = {
          id: doc.id,
          fileName: doc.fileName,
          type: doc.type,
          url: doc.url,
        };
      }
      return acc;
    }, {});

    setClaimInputs({
      isPreAuth: data.isPreAuth,
      patientId: data.patientId,
      doctorName: data.doctorName,
      tpaName: data.tpaName,
      insuranceCompany: data.insuranceCompany,
      status: data.status,
      description: data.description,
      preAuth: "",
      additionalNotes: data.additionalNotes || "",
      OTHER: documentMap.OTHER || [],
      CLINIC_PAPER: documentMap.CLINIC_PAPER || "",
      ICP: documentMap.ICP || "",
      CURRENT_INVESTIGATION: documentMap.CURRENT_INVESTIGATION || "",
      PAST_INVESTIGATION: documentMap.PAST_INVESTIGATION || "",
      SETTLEMENT_LETTER: documentMap.SETTLEMENT_LETTER || "",
      DISCHARGE_OTHER: documentMap.DISCHARGE_OTHER || [],
      dischargeSummary: data?.dischargeSummary,
      dateOfDischarge: data?.dateOfDischarge || "",
    });
  }, [data]);
  const handleSelectChange = (value: string | boolean, name: string) => {
    setClaimInputs((prev) => {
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
        setClaimInputs((prev) => removeFromSlot(prev, value));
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
      setClaimInputs((prev) => appendUploads(prev, name, uploaded, files));
      toast.success(files.length > 1 ? "Files uploaded successfully" : "File uploaded successfully");
    } catch (error) {
      console.error("Upload failed:", error);
      toast.error(files.length > 1 ? "Failed to upload files" : "Failed to upload file");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateClaim = async () => {
    if (Array.isArray(claimInputs.DISCHARGE_OTHER) && claimInputs.DISCHARGE_OTHER.length > 0) {
    console.log(claimInputs.DISCHARGE_OTHER)
      const missingRemark = claimInputs.DISCHARGE_OTHER.some(
      (file) => !file.remark || file.remark.trim() === "" || file.remark === "custom remark"
    );
    if (missingRemark) {
      toast.error("Please add a note for all miscellaneous documents.");
      return;
    }
  }
    try {
      const {
        CLINIC_PAPER,
        PAST_INVESTIGATION,
        CURRENT_INVESTIGATION,
        OTHER,
        ICP,
        preAuth,
        status,
        description,
        dischargeSummary,
        SETTLEMENT_LETTER,
        DISCHARGE_OTHER,
        ...others
      } = claimInputs;


      const documents = [
        ...(Array.isArray(DISCHARGE_OTHER) ? DISCHARGE_OTHER.map(toApiDocument) : []),
        ...(Array.isArray(OTHER) ? OTHER.map(toApiDocument) : []),
      ].filter(Boolean);

      const payload = {
        ...others,
        dischargeSummary,
        dateOfDischarge: claimInputs.dateOfDischarge,
        // starting discharge sets the status; editing discharge details later keeps it
        ...(!isEditMode && { status: StatusType.DISCHARGE_INITIATED }),
        documents,
      };

      setLoading(true);
      const res = await updateClaims(payload, claimId);
      if (res?.status == 200) {
        await updateClaimStatusAfterModalSuccess(StatusType.DISCHARGE_INITIATED);
        onOpenChange(!open);
        fetchClaimsById();
        void announceAction("Updated Claim with Discharge!");
      }
    } catch (error) {
      toast.error("Failed to update claim with discharge!");
      console.error("Upload error:", error);
    } finally {
      setLoading(false);
    }
  };
  const handleClose = () => {
    setModalProcessingStatus?.("")
    onOpenChange(!open);
  };


  return (
    <>
      {loading && <LoadingOverlay />}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="min-w-5xl max-w-md text-center p-8 rounded-lg">
          <DialogHeader>
            <DialogTitle>
              {isEditMode ? `Edit ${selectedTab}` : `Create ${selectedTab}`}
            </DialogTitle>
          </DialogHeader>
          <div className="realtive w-full">
            <div className="bg-white  w-full  mx-auto mt-4">
              <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
                {/* <Input
                  placeholder="Doctor Name"
                  className="pl-2 w-full bg-primary-tint text-sm font-semibold text-black "
                  value={claimInputs.doctorName}
                  onChange={(e) =>
                    handleSelectChange(e.target.value, "doctorName")
                  }
                /> */}
              </div>

              <div className="my-4">
                <Label className="text-xs text-gray-500 ml-1 mb-1">Discharge Date</Label>
                <DatePicker2
                date={claimInputs.dateOfDischarge ? new Date(claimInputs.dateOfDischarge) : undefined}
                onChange={(date) =>
                  handleSelectChange(date ? date.toISOString() : "", "dateOfDischarge")
                }
                disableFuture
                placeholder="Discharge Date"
                disableBefore={data?.dateOfAdmission ? new Date(data.dateOfAdmission) : undefined}
              />
              </div>

              {
                <div className="my-4">
                  <textarea
                    value={claimInputs.dischargeSummary}
                    onChange={(e) =>
                      handleSelectChange(e.target.value, "dischargeSummary")
                    }
                    placeholder="Description"
                    className="bg-primary-tint pl-2 text-sm font-semibold text-black  min-h-[100px] outline-blue-300  focus:outline-border w-full"
                  />
                </div>
              }

              {/* Upload Fields */}

              {/* <FileDrag
                title={"Settlement"}
                multiple={false}
                onChange={handleFileChange}
                name={"SETTLEMENT_LETTER"}
                //   claimInputs={claimInputs.SETTLEMENT_LETTER}
              /> */}


              <FileDrag
                title={
                  "Discharge Documents (Discharge Summary,Final Bill,OT notes in case of surgery)"
                }
                multiple={true}
                onChange={handleFileChange}
                name={"DISCHARGE_OTHER"}
                onRemarkChange={(fileName, remark) => {
                setClaimInputs((prev) => ({
                  ...prev,
                  DISCHARGE_OTHER: Array.isArray(prev.DISCHARGE_OTHER)
                    ? prev.DISCHARGE_OTHER.map((file) =>
                        (file?.fileName === fileName || file?.name === fileName)
                          ? { ...file, remark }
                          : file
                      )
                    : prev.DISCHARGE_OTHER,
                }));
              }}
                claimInputs={Array.isArray(claimInputs?.DISCHARGE_OTHER) ? claimInputs?.DISCHARGE_OTHER : []}
              />

              {/* Action Buttons */}
              <div className="mt-6 flex justify-end space-x-4 absolute bottom-2 right-5">
                <Button
                  onClick={handleClose}
                  className="text-primary"
                  variant="outline"
                >
                  Cancel
                </Button>

                <Button
                  onClick={handleCreateClaim}
                  className="bg-primary px-4"
                >
                  {isEditMode ? `Edit ${selectedTab}` : `Create ${selectedTab}`}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
