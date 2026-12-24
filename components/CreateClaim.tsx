"use client";

import FileDrag from "@/components/FileDrag";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { Tabs } from "@/components/Tabs";
import { Label } from "@/components/ui/label";
import Cookies from "js-cookie";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { INSURANCE_COMPANIES, TPA_OPTIONS } from "@/constants/menu";
import { createClaims } from "@/services/claims";
import { uploadManyFiles } from "@/services/files";
import { appendUploads, asArray, removeFromSlot, setRemark } from "@/lib/claimDocuments";
import {
  createPatient,
  getPatientById,
  getPatients,
  getPatientsByDropdownParams,
  getPatientsByParams,
} from "@/services/patients";
import { useRouter } from "next/navigation";
import { ChevronDown, Info, Plus, Search } from "lucide-react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, useRef } from "react";
import Image from "next/image";
import { userRound } from "@/assets";
import PatientFormDialog from "@/components/CreateEdit";
import LoadingOverlay from "@/components/LoadingOverlay";
import SelectComponent from "./SelectComponent";
import Link from "next/link";
import { getUsersDropdown } from "@/services/users";
import { bulkDeleteFiles } from "@/services/files";
import CreateEditUser from "@/components/CreateEditUser";
import CreateUser from "@/components/CreateUser";
import { DatePicker2 } from "./DatePicker2";
import DoctorAutocomplete from "./DoctorAutocomplete";
import PatientSearch from "./PatientSearch";
import AiChatPanel from "@/components/claim-chat/AiChatPanel";
import CapturedPanel from "@/components/claim-chat/CapturedPanel";
import { useClaimChat } from "@/components/claim-chat/useClaimChat";
import {
  ADMISSION_TYPES,
  DEFAULT_ROOM,
  PAYER_TYPES,
  ROOM_CATEGORIES,
  isDraftFilled,
  missingRequired,
  requiredProgress,
  type DraftKey,
} from "@/lib/claimDraft";

export default function CreateClaim({
  handleCreateClaim,
  loading,
  setLoading,
  claimInputs,
  setClaimInputs,
  isEditMode = false,
  initialHospitalId = "",
  embedded = false, // inside the claim workspace tab: no full-height scroll area, buttons in the flow
}) {
  const [patients, setPatients] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [openPatientDialog, setOpenPatientDialog] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [hospitals, setHospitals] = useState([]);
  const [hospitalSearch, setHospitalSearch] = useState("");
  const [hospitalSearchLoading, setHospitalSearchLoading] = useState(false);
  const [debouncedHospitalSearchTerm, setDebouncedHospitalSearchTerm] = useState("");
  const [selectedHospitalId, setSelectedHospitalId] = useState("");
  const [openHospitalDialog, setOpenHospitalDialog] = useState(false);
  const [newHospitalUser, setNewHospitalUser] = useState(null);
  // Description is optional and hidden by default; shown when toggled or already filled.
  const [showDescription, setShowDescription] = useState(false);

  const router = useRouter();
  const params = useParams();
  const id = params.id;
  const roles = Cookies.get("user_role")?.split(",") || [];
  const isUserAdminOrSuperAdmin = roles?.includes("ADMIN") || roles?.includes("SUPER_ADMIN");
  const isHospitalRole = roles?.includes("HOSPITAL") || roles?.includes("HOSPITAL_MANAGER");
  const loggedInUserId =
    typeof window !== "undefined" ? localStorage.getItem("userId") ?? "" : "";

  // ── 1 Sync hospitalId from initialHospitalId (edit mode) or role ──
  useEffect(() => {
    if (isHospitalRole && loggedInUserId) {
      setSelectedHospitalId(loggedInUserId);
    } else if (initialHospitalId) {
      setSelectedHospitalId(initialHospitalId);
    }
  }, [initialHospitalId]); // re-fires when API data arrives

  // ── 2 Auto-select first hospital in create mode (admin only) ──
  useEffect(() => {
    if (!isEditMode && isUserAdminOrSuperAdmin && hospitals.length > 0 && !selectedHospitalId) {
      setSelectedHospitalId(hospitals[0]?.id);
    }
  }, [hospitals]);

  // ── 3 Fetch patients when search or hospital changes ──
  useEffect(() => {
    if (isEditMode && initialHospitalId && !selectedHospitalId) return; // wait for hospitalId in edit mode
      if (!debouncedSearchTerm && !selectedHospitalId) return; // ← add this line
    if (aiEnabled) return; // the new form searches only when asked

    fetchPatients();
  }, [debouncedSearchTerm, selectedHospitalId]);

  // ── 4 Fetch single patient by id (edit mode) ──
  useEffect(() => {
    fetchPatientsById();
  }, [claimInputs.patientId]);

  // ── Debounce patient search ──
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedSearchTerm(searchTerm), 500);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // ── Debounce hospital search ──
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedHospitalSearchTerm(hospitalSearch), 500);
    return () => clearTimeout(handler);
  }, [hospitalSearch]);

  // ── Fetch hospitals (on search change) ──
  useEffect(() => {
    fetchHospitalsDropdown();
  }, [debouncedHospitalSearchTerm]);

  // The AI Chat tab exists only when creating a claim. Both tabs read and write the same claimInputs.
  const aiEnabled = !isEditMode && !embedded;
  const [activeTab, setActiveTab] = useState(0);
  const [showRequiredErrors, setShowRequiredErrors] = useState(false);
  // fields the user typed or picked by hand: the AI chat never overwrites these
  const manualKeys = useRef<Set<string>>(new Set(claimInputs.patientId ? ["patientId"] : []));

  const handleSelectChange = (value: string | boolean, name: string) => {
    manualKeys.current.add(name);
    setClaimInputs((prev) => ({ ...prev, [name]: value }));
  };

  const handleHospitalChange = (hospitalId: string) => {
    setSelectedHospitalId(hospitalId);
    setClaimInputs((prev) => ({ ...prev, patientId: "" }));
  };

  const fetchHospitalsDropdown = async () => {
    setHospitalSearchLoading(true);
    try {
      const res = await getUsersDropdown("HOSPITAL", debouncedHospitalSearchTerm);
      if (res?.status === 200) setHospitals(res?.data);
    } catch (err) {
      console.error("Failed to fetch hospitals:", err);
    } finally {
      setHospitalSearchLoading(false);
    }
  };

  const fetchPatients = async () => {
    setSearchLoading(true);
    try {
      const query: any = { sortOrder: "desc" };
      if (debouncedSearchTerm) query.search = debouncedSearchTerm;
      if (selectedHospitalId) query.hospitalId = selectedHospitalId;
      const res = await getPatientsByDropdownParams(query);
      if (res?.status == 200) setPatients(res.data);
    } catch (err) {
      console.error("Failed to fetch patients:", err);
    } finally {
      setSearchLoading(false);
    }
  };

  const fetchPatientsById = async () => {
    try {
      if (claimInputs.patientId && !patients.some(p => p.id === claimInputs.patientId)) {
        const res = await getPatientById(claimInputs.patientId);
        if (res?.status == 200) {
          setPatients((prev) =>
            prev.some(p => p.id === res.data.id) ? prev : [...prev, res.data]
          );
        }
      }
    } catch (err) {
      console.error("Failed to fetch patient by id:", err);
    }
  };

  const handleCreatePatient = async (payload) => {
    const { name, age, fileName, url, hospitalId } = payload;
    const dataToSend = isUserAdminOrSuperAdmin
      ? { name, age, fileName, url, hospitalId }
      : { name, age, fileName, url };
    try {
      setLoading(true);
      const response = await createPatient(dataToSend);
      if (response.status == 201) {
        if (aiEnabled) setPatients((prev) => [...prev, response.data]);
        else fetchPatients();
        manualKeys.current.add("patientId");
        setClaimInputs((prev) => ({ ...prev, patientId: response?.data?.id }));
      }
    } catch (error: any) {
      console.error("Error creating patient:", error.response?.data || error.message);
    } finally {
      setLoading(false);
    }
  };

  // Finds the real patient for a name heard by the AI chat. Only one exact (case-insensitive) match is accepted,
  // so a claim is never attached to a similar-looking patient by mistake.
  const resolvePatient = useCallback(
    async (name: string) => {
      const query: any = { sortOrder: "desc", search: name };
      if (selectedHospitalId) query.hospitalId = selectedHospitalId;
      const res = await getPatientsByDropdownParams(query);
      const list: any[] = res?.status == 200 && Array.isArray(res.data) ? res.data : [];
      const wanted = name.trim().toLowerCase();
      const exact = list.filter((p) => String(p?.name ?? "").trim().toLowerCase() === wanted);
      if (exact.length !== 1) return null;
      const found = exact[0];
      setPatients((prev) => (prev.some((p) => p.id === found.id) ? prev : [...prev, found]));
      return { id: found.id as string, name: found.name as string };
    },
    [selectedHospitalId],
  );

  const chat = useClaimChat({
    claimInputs,
    setClaimInputs,
    resolvePatient,
    manualKeys: manualKeys.current,
  });

  const patientLabel = patients.find((p) => p.id === claimInputs.patientId)?.name ?? "";
  const progress = requiredProgress(claimInputs);
  // Create needs all seven required fields for a new claim. Editing an existing claim keeps its old rules,
  // because those claims have no payer, policy or admission-type values to fill in.
  const createBlocked = aiEnabled && !progress.complete;

  const reviewInForm = () => {
    const missing = missingRequired(claimInputs);
    setShowRequiredErrors(missing.length > 0);
    if (!claimInputs.patientId && claimInputs.patientNameDraft) setSearchTerm(claimInputs.patientNameDraft);
    setActiveTab(0);
    if (missing.length) toast.info(`Still needed: ${missing.map((f) => f.label).join(", ")}`);
  };

  const requiredError = (key: DraftKey, message: string) =>
    aiEnabled && showRequiredErrors && !isDraftFilled(claimInputs, key) ? message : undefined;

  const handleFileChange = async (value, name, multiple) => {
    if (name == "remove") {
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

  // One at a time: a second click while a save is running is ignored (the button also shows a spinner).
  const submittingRef = useRef(false);
  const [busy, setBusy] = useState<string | null>(null);
  const submit = async (key: string, status?: string) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setBusy(key);
    try {
      await handleCreateClaim(status);
    } finally {
      submittingRef.current = false;
      setBusy(null);
    }
  };
  const disabled = loading || busy !== null;

  const patientSelect = (
    <Select value={claimInputs.patientId} onValueChange={(value) => handleSelectChange(value, "patientId")}>
      <SelectTrigger id="claim-patient" className="w-full bg-neutral-bg">
        <SelectValue placeholder="Select patient" />
      </SelectTrigger>
      <SelectContent>
        <div className="flex items-center border-b px-2 pb-2">
          <Search size={16} className="mr-2 text-primary" aria-hidden="true" />
          <Input
            placeholder="Search here..."
            aria-label="Search patients"
            className="h-8 border-none shadow-none"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
          />
        </div>
        <button
          type="button"
          onClick={() => setOpenPatientDialog(true)}
          className="focus-ring flex w-full items-center rounded p-2 text-sm outline-none hover:bg-accent"
        >
          <Plus size={16} className="mr-2 text-primary" aria-hidden="true" />
          Add New Patient
        </button>
        {searchLoading ? (
          <p className="px-2 py-1 text-sm text-muted-foreground">Loading...</p>
        ) : patients?.length ? (
          patients.map((item) => (
            <SelectItem key={item.id} value={item.id} className="flex items-center">
              <Image src={userRound} alt="" width={20} height={20} />
              {isUserAdminOrSuperAdmin ? `${item.name}  ${item.hospital?.name ?? ""}` : item.name}
            </SelectItem>
          ))
        ) : (
          <p className="px-2 py-1 text-sm text-muted-foreground">
            {isUserAdminOrSuperAdmin && selectedHospitalId ? "No patients for this hospital" : "No Patients"}
          </p>
        )}
      </SelectContent>
    </Select>
  );

  const searchPatients = async (term: string) => {
    const query: any = { sortOrder: "desc", search: term };
    if (selectedHospitalId) query.hospitalId = selectedHospitalId;
    const res = await getPatientsByDropdownParams(query);
    if (res?.status != 200) throw new Error("Patient search failed");
    return res.data;
  };

  const patientSearch = (
    <PatientSearch
      key={selectedHospitalId} // results belong to one hospital
      id="claim-patient"
      term={searchTerm}
      onTermChange={setSearchTerm}
      search={searchPatients}
      selectedName={claimInputs.patientId ? patientLabel || "Selected patient" : ""}
      onSelect={(patient) => {
        setPatients((prev) => (prev.some((p) => p.id === patient.id) ? prev : [...prev, patient]));
        handleSelectChange(patient.id, "patientId");
        setSearchTerm("");
      }}
      onClear={() => handleSelectChange("", "patientId")}
      onAddNew={() => setOpenPatientDialog(true)}
      showHospital={isUserAdminOrSuperAdmin}
    />
  );

  const hospitalSelect = (
    <Select value={selectedHospitalId} onValueChange={handleHospitalChange}>
      <SelectTrigger id="claim-hospital" className="w-full bg-neutral-bg">
        <SelectValue placeholder="Select hospital" />
      </SelectTrigger>
      <SelectContent>
        <div className="flex items-center border-b px-2 pb-2">
          <Search size={16} className="mr-2 text-primary" aria-hidden="true" />
          <Input
            placeholder="Search hospital..."
            aria-label="Search hospitals"
            className="h-8 border-none shadow-none"
            value={hospitalSearch}
            onChange={(e) => setHospitalSearch(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
          />
        </div>
        <button
          type="button"
          onClick={() => setOpenHospitalDialog(true)}
          className="focus-ring flex w-full items-center rounded p-2 text-sm outline-none hover:bg-accent"
        >
          <Plus size={16} className="mr-2 text-primary" aria-hidden="true" />
          Add New Hospital
        </button>
        {selectedHospitalId && (
          <button
            type="button"
            onClick={() => {
              setSelectedHospitalId("");
              setClaimInputs((prev) => ({ ...prev, patientId: "" }));
            }}
            className="focus-ring flex w-full items-center rounded p-2 text-sm text-muted-foreground outline-none hover:bg-accent"
          >
            Clear hospital filter
          </button>
        )}
        {hospitalSearchLoading ? (
          <div className="px-2 py-1 text-sm text-muted-foreground">Loading...</div>
        ) : hospitals.length ? (
          hospitals.map((hospital) => (
            <SelectItem key={hospital.id} value={hospital.id}>
              {hospital.name}
            </SelectItem>
          ))
        ) : (
          <p className="px-2 py-1 text-sm text-muted-foreground">No hospitals found</p>
        )}
      </SelectContent>
    </Select>
  );

  const docProps = { multiple: true, remarks: false, onChange: handleFileChange, variant: "dropzone" as const };

  return (
    <div className={embedded ? "relative pb-8" : "p-4 md:p-5"}>
      <div className="mx-auto w-full max-w-6xl">
        {/* Header: title on the left, pre-auth switch on the right */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-foreground">{isEditMode ? "Edit Claim" : "Add New Claim"}</h2>
          <div className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3 shadow-card">
            <Checkbox
              id="isPreAuth"
              onCheckedChange={(e) => handleSelectChange(e, "isPreAuth")}
              checked={claimInputs.isPreAuth}
            />
            <Label htmlFor="isPreAuth" className="text-sm font-semibold">
              Is Pre-Auth Done?
            </Label>
          </div>
        </div>

        {!embedded && (
          <div className="mt-3">
            <Tabs
              labels={["Fill Form", "✦ AI Chat"]}
              activeTab={aiEnabled ? activeTab : 0}
              onTabChange={setActiveTab}
              disabledTabs={aiEnabled ? [] : [1]}
              ariaLabel="Add claim sections"
            />
          </div>
        )}

        {aiEnabled && activeTab === 1 && (
          <div role="tabpanel" aria-label="AI Chat" className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_17rem] lg:grid-cols-[minmax(0,1fr)_20rem]">
            <AiChatPanel chat={chat} className="h-[36rem] md:h-[40rem] md:max-h-[72vh]" />
            <CapturedPanel
              claimInputs={claimInputs}
              patientLabel={patientLabel}
              onReview={reviewInForm}
              className="md:h-[40rem] md:max-h-[72vh]"
            />
          </div>
        )}

        {/* Fill Form stays mounted while AI Chat is open, so nothing typed or uploaded is lost */}
        <div hidden={aiEnabled && activeTab === 1} className="mt-4 w-full rounded-xl bg-card p-4 shadow-card md:p-6">
          {/* Patient and insurance details */}
          <div className="grid grid-cols-1 gap-x-4 gap-y-5 md:grid-cols-2">
            {isUserAdminOrSuperAdmin && (
              <Field label="Hospital" id="claim-hospital" labelClassName={CAPS_LABEL} injectProps={false} className="md:col-span-2">
                {hospitalSelect}
              </Field>
            )}
            <Field
              label="Patient name"
              id="claim-patient"
              required
              requiredMark="asterisk"
              labelClassName={CAPS_LABEL}
              injectProps={false}
              error={requiredError("patient", "Select a patient")}
            >
              {aiEnabled ? patientSearch : patientSelect}
            </Field>
            <Field
              label="Dr. name"
              id="claim-doctor"
              required
              requiredMark="asterisk"
              labelClassName={CAPS_LABEL}
              error={requiredError("doctor", "Enter the doctor's name")}
            >
              <DoctorAutocomplete
                className="bg-neutral-bg"
                placeholder="Enter doctor name"
                value={claimInputs.doctorName}
                onChange={(value) => handleSelectChange(value, "doctorName")}
                hospitalId={isUserAdminOrSuperAdmin ? selectedHospitalId : undefined}
              />
            </Field>
            <Field label="TPA name" id="claim-tpa" labelClassName={CAPS_LABEL} injectProps={false}>
              <SelectComponent
                id="claim-tpa"
                value={claimInputs.tpaName}
                onValueChange={(value) => handleSelectChange(value, "tpaName")}
                selectOption={TPA_OPTIONS}
                label="TPA"
                placeholder="Select TPA"
                searchable
              />
            </Field>
            <Field
              label="Insurance company"
              id="claim-insurance"
              helper="Only payers the hospital is empanelled with"
              labelClassName={CAPS_LABEL}
              injectProps={false}
            >
              <SelectComponent
                id="claim-insurance"
                aria-describedby="claim-insurance-helper"
                value={claimInputs.insuranceCompany}
                onValueChange={(value) => handleSelectChange(value, "insuranceCompany")}
                selectOption={INSURANCE_COMPANIES}
                label="company"
                placeholder="Select company"
                searchable
              />
            </Field>
          </div>

          {/* Description of an existing claim. The new form does not have it. */}
          {!aiEnabled && (
          <div className="mt-5">
            {showDescription || claimInputs.description ? (
              <Field label="Description" id="claim-description" labelClassName={CAPS_LABEL}>
                <Textarea
                  className="bg-neutral-bg"
                  value={claimInputs.description}
                  onChange={(e) => handleSelectChange(e.target.value, "description")}
                  placeholder="Description"
                />
              </Field>
            ) : (
              <button
                type="button"
                onClick={() => setShowDescription(true)}
                className="focus-ring flex items-center gap-1 rounded text-sm font-semibold text-link outline-none hover:underline"
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Add description
              </button>
            )}
          </div>
          )}

          <PatientFormDialog
            open={openPatientDialog}
            onOpenChange={setOpenPatientDialog}
            onSubmit={handleCreatePatient}
            defaultData={selectedPatient}
            isEditMode={!!selectedPatient}
            hospitals={hospitals}
            preSelectedHospitalId={selectedHospitalId}
          />

          <CreateEditUser
            open={openHospitalDialog}
            onOpenChange={(isOpen) => {
              setOpenHospitalDialog(isOpen);
              if (!isOpen) setNewHospitalUser(null);
            }}
            isEditMode={false}
            title="Add Hospital"
          >
            <CreateUser
              userData={null}
              setUserData={setNewHospitalUser}
              setOpenDialog={setOpenHospitalDialog}
              fetchUsers={fetchHospitalsDropdown}
              defaultRole="HOSPITAL"
              disableRole={true}
              onSuccess={(createdUser) => {
                setSelectedHospitalId(createdUser.id);
                setOpenHospitalDialog(false);
                fetchHospitalsDropdown();
              }}
            />
          </CreateEditUser>

          {/* Documents. Pre-auth documents show only while "Is Pre-Auth Done?" is ticked; what was uploaded is kept if it is unticked. */}
          <div className="mt-6">
            {claimInputs?.isPreAuth && (
              <FileDrag title="Pre-auth documents" name="PRE_AUTH" claimInputs={asArray(claimInputs?.PRE_AUTH)} {...docProps} />
            )}
            <FileDrag title="ICP" name="ICP" claimInputs={asArray(claimInputs?.ICP)} {...docProps} />
            <FileDrag title="Clinic Paper" name="CLINIC_PAPER" claimInputs={asArray(claimInputs?.CLINIC_PAPER)} {...docProps} />
            <FileDrag title="Past Investigation" name="PAST_INVESTIGATION" claimInputs={asArray(claimInputs?.PAST_INVESTIGATION)} {...docProps} />
            <FileDrag title="Current Investigation" name="CURRENT_INVESTIGATION" claimInputs={asArray(claimInputs?.CURRENT_INVESTIGATION)} {...docProps} />
            <FileDrag
              title="MIC Documents"
              name="OTHER"
              claimInputs={asArray(claimInputs?.OTHER)}
              {...docProps}
              remarks={undefined}
              onRemarkChange={(fileName, remark) => setClaimInputs((prev) => setRemark(prev, "OTHER", fileName, remark))}
            />
          </div>

          <Field label="Additional notes" id="claim-notes" labelClassName={CAPS_LABEL}>
            <Textarea
              rows={1}
              className="min-h-12 bg-neutral-bg"
              value={claimInputs.additionalNotes}
              onChange={(e) => handleSelectChange(e.target.value, "additionalNotes")}
            />
          </Field>

          {/* Claim information */}
          <section aria-labelledby="claim-info-heading" className="mt-6 rounded-xl bg-primary-tint p-4">
            <h3 id="claim-info-heading" className="sr-only">
              Claim information
            </h3>
            <p className="mb-4 flex items-start gap-2 text-xs text-primary-pressed">
              <Info className="mt-px size-4 shrink-0" aria-hidden="true" />
              This field is view-only in Phase 1. You will be able to add a valuation option in a later release.
            </p>
            <div className="grid grid-cols-1 gap-x-4 gap-y-4 md:grid-cols-2">
              {aiEnabled ? (
                <>
                  <Field
                    label="Payer type"
                    id="claim-payer-type"
                    required
                    requiredMark="asterisk"
                    labelClassName={CAPS_LABEL}
                    injectProps={false}
                    error={requiredError("payerType", "Select the payer type")}
                  >
                    <SelectComponent
                      id="claim-payer-type"
                      value={claimInputs.payerType ?? ""}
                      onValueChange={(value) => handleSelectChange(value, "payerType")}
                      selectOption={PAYER_TYPES}
                      label="payer type"
                      placeholder="Select"
                      className="w-full justify-between bg-background text-foreground"
                    />
                  </Field>
                  <Field
                    label="Beneficiary / policy number"
                    id="claim-policy"
                    required
                    requiredMark="asterisk"
                    labelClassName={CAPS_LABEL}
                    error={requiredError("policyNumber", "Enter the policy or beneficiary number")}
                  >
                    <Input
                      className="bg-background"
                      placeholder="As on the card"
                      value={claimInputs.policyNumber ?? ""}
                      onChange={(e) => handleSelectChange(e.target.value, "policyNumber")}
                    />
                  </Field>
                  <Field
                    label="Admission type"
                    id="claim-admission-type"
                    required
                    requiredMark="asterisk"
                    labelClassName={CAPS_LABEL}
                    injectProps={false}
                    error={requiredError("admissionType", "Select the admission type")}
                  >
                    <SelectComponent
                      id="claim-admission-type"
                      value={claimInputs.admissionType ?? ""}
                      onValueChange={(value) => handleSelectChange(value, "admissionType")}
                      selectOption={ADMISSION_TYPES}
                      label="admission type"
                      placeholder="Select"
                      className="w-full justify-between bg-background text-foreground"
                    />
                  </Field>
                </>
              ) : (
                <>
                  <ViewOnlyField id="claim-payer-type" label="Payer type" placeholder="Select" dropdown />
                  <ViewOnlyField id="claim-policy" label="Beneficiary / policy number" placeholder="As on the card" />
                  <ViewOnlyField id="claim-admission-type" label="Admission type" placeholder="Select" dropdown />
                </>
              )}
              <Field
                label="Admission date"
                id="claim-admission-date"
                required={aiEnabled}
                requiredMark="asterisk"
                labelClassName={CAPS_LABEL}
                injectProps={false}
                error={requiredError("admittedOn", "Pick the admission date")}
              >
                <DatePicker2
                  id="claim-admission-date"
                  date={claimInputs.dateOfAdmission ? new Date(claimInputs.dateOfAdmission) : undefined}
                  onChange={(date) => {
                    handleSelectChange(date ? date.toISOString() : "", "dateOfAdmission");
                    // Clear discharge if it's before new admission date
                    if (date && claimInputs.dateOfDischarge) {
                      const discharge = new Date(claimInputs.dateOfDischarge);
                      if (discharge < date) {
                        handleSelectChange("", "dateOfDischarge");
                      }
                    }
                  }}
                  placeholder="dd-mm-yyyy"
                />
              </Field>
              {aiEnabled ? (
                <Field label="Room category" id="claim-room" labelClassName={CAPS_LABEL} injectProps={false}>
                  <SelectComponent
                    id="claim-room"
                    value={claimInputs.roomCategory ?? DEFAULT_ROOM}
                    onValueChange={(value) => handleSelectChange(value, "roomCategory")}
                    selectOption={ROOM_CATEGORIES}
                    label="room category"
                    placeholder="Select"
                    className="w-full justify-between bg-background text-foreground"
                  />
                </Field>
              ) : (
                <ViewOnlyField id="claim-room" label="Room category" value="General ward" dropdown />
              )}
              <ViewOnlyField id="claim-procedure" label="Procedure / package" value="From payer package master" dropdown />
              <Field
                label="Diagnosis"
                id="claim-diagnosis"
                required={aiEnabled}
                requiredMark="asterisk"
                labelClassName={CAPS_LABEL}
                error={requiredError("diagnosis", "Enter the diagnosis")}
              >
                <Input
                  placeholder="e.g. Cholelithiasis"
                  value={claimInputs.diagnosis}
                  onChange={(e) => handleSelectChange(e.target.value, "diagnosis")}
                />
              </Field>
              <Field label="Estimate (Rs)" id="claim-estimate" labelClassName={CAPS_LABEL}>
                <Input
                  placeholder="Total of all heads"
                  value={claimInputs.provisionalAmount}
                  onChange={(e) => handleSelectChange(e.target.value, "provisionalAmount")}
                />
              </Field>
            </div>
          </section>
        </div>

        {/* Actions */}
        <div className="mt-4 flex flex-wrap justify-end gap-3">
          <Button variant="outline" asChild>
            <Link href="/claims">Cancel</Link>
          </Button>
          {claimInputs.status == "" && (
            <Button variant="secondary" disabled={disabled} loading={busy === "draft"} onClick={() => submit("draft", "DRAFT")}>
              Save as Draft
            </Button>
          )}
          {claimInputs.status === "DRAFT" ? (
            <>
              <Button disabled={disabled} loading={busy === "create"} onClick={() => submit("create", "PENDING")}>
                Create Claim
              </Button>
              <Button disabled={disabled} loading={busy === "update"} onClick={() => submit("update")}>
                Update Draft
              </Button>
            </>
          ) : (
            <Button
              disabled={disabled || createBlocked}
              aria-describedby={createBlocked ? "create-hint" : undefined}
              loading={busy === "create"}
              onClick={() => submit("create", claimInputs.status)}
            >
              {isEditMode ? "Update Claim" : "Create"}
            </Button>
          )}
        </div>
        {createBlocked && (
          <p id="create-hint" className="mt-2 text-right text-xs text-muted-foreground">
            Complete the {progress.total - progress.done} remaining required {progress.total - progress.done === 1 ? "field" : "fields"} to enable Create.
          </p>
        )}
      </div>
    </div>
  );
}

const CAPS_LABEL = "text-xs font-bold uppercase tracking-wide";

// A control shown for information only (no state, not sent with the claim). Read-only inputs stay focusable and are announced as read-only.
function ViewOnlyField({
  id,
  label,
  value = "",
  placeholder,
  dropdown = false,
}: {
  id: string;
  label: string;
  value?: string;
  placeholder?: string;
  dropdown?: boolean;
}) {
  return (
    <Field label={label} id={id} labelClassName={CAPS_LABEL} injectProps={false}>
      <div className="relative">
        <Input id={id} readOnly aria-readonly="true" value={value} placeholder={placeholder} className={dropdown ? "bg-background pr-9" : "bg-background"} />
        {dropdown && (
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        )}
      </div>
    </Field>
  );
}
