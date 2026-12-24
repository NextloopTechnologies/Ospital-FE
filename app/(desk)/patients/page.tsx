"use client";
import { useHospital } from "@/components/shell/HospitalProvider";
import { announceAction } from "@/lib/notificationAlerts";
import { SearchInput } from "@/components/SearchInput";
import Image from "next/image";
import { Pencil, Trash2, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import DeletePopup from "@/components/DeletePopup";
import { useEffect, useMemo, useRef, useState } from "react";
import PatientFormDialog from "@/components/CreateEdit";
import {  getUsersDropdown } from "@/services/users";
import {
  createPatient,
  deletePatient,
  getPatients,
  getPatientsByParams,
  updatePatient,
} from "@/services/patients";
import LoadingOverlay from "@/components/LoadingOverlay";
import Link from "next/link";
import Avtar from "@/components/Avtar";
import { useRouter } from "next/navigation";
import Cookies from "js-cookie";
import User from "../user/page";

export default function Patients() {
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openPatientDialog, setOpenPatientDialog] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
    const [hospitals, setHospitals] = useState([]);

  const router = useRouter();
  const [patients, setPatients] = useState([]);

  const [page, setPage] = useState(1);
  const [pageSize] = useState(10); // number of patients per request
  const [hasMore, setHasMore] = useState(true);
  const loaderRef = useRef<HTMLDivElement | null>(null);
  const handleDelete = (id: string) => {
    setSelectedId(id);
    setOpenDeleteDialog(true);
  };

  const confirmDelete = async () => {
    setOpenDeleteDialog(false);
    const res = await deletePatient(selectedId);
    if (res?.status == 200) {
      if (res?.status === 200) {
    void announceAction("Patient deleted");
    // Remove the deleted patient from state
    setPatients((prevPatients) => prevPatients.filter((p) => p.id !== selectedId));
  }
    }
  };

  const handleCreatePatient = () => {
    setSelectedPatient(null);
    setOpenPatientDialog(true);
  };

  const handleEditPatient = (id) => {
    setOpenPatientDialog(true);
    setSelectedPatient(patients.filter((item) => item.id == id)?.[0]);
  };

  const handleSubmitPatient = async (payload) => {
  if (selectedPatient) {
    // Update existing patient
    const { name, age, fileName, url } = payload;
    
    try {
      setLoading(true);
      const response = await updatePatient(
        { name, age, fileName, url },
        selectedPatient.id
      );

      if (response?.status === 200) {
        void announceAction("Patient updated");
        const updatedPatient = response.data;

        // Update local state for just that patient
        setPatients((prevPatients) =>
          prevPatients.map((patient) =>
            patient.id === updatedPatient.id ? { ...patient, ...updatedPatient } : patient
          )
        );
      }
    } catch (error: any) {
      console.error(
        "Error updating patient:",
        error.response?.data || error.message
      );
    } finally {
      setLoading(false); // Ensure the loader stops regardless of success or failure
    }
  } else {
    // Create new patient
    const { name, age, fileName, url, hospitalId } = payload;
    const dataToSend = isUserAdminOrSuperAdmin
      ? { name, age, fileName, url, hospitalId }
      : { name, age, fileName, url };

    try {
      setLoading(true);
      const response = await createPatient(dataToSend);
      void announceAction("Patient added");
 
        setPage(1);
        fetchPatients(1, true);
    } catch (error: any) {
      console.error(
        "Error creating patient:",
        error.response?.data || error.message
      );
    } finally {
      setLoading(false); 
    }
  }
  
};

  const roles = Cookies.get("user_role")?.split(",") || []; 
  const { hospitalId, scopeParams, ready: hospitalReady } = useHospital();
  const isUserAdminOrSuperAdmin = roles?.includes("ADMIN") || roles?.includes("SUPER_ADMIN");


  const fetchHospitalsDropdown = async () => {
    setLoading(true);
    try {
      const res = await getUsersDropdown("HOSPITAL");
      if (res?.status === 200) {
        setHospitals(res?.data);
      }
    } catch (err) {
      console.error("Failed to fetch hospitals:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHospitalsDropdown();
  }, []);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 500); 

    return () => {
      clearTimeout(handler); 
    };
  }, [searchTerm])

  const fetchPatients = async (pageNum = 1, reset = false) => {
    setLoading(true);
    try {
      const query: any = {
        skip: (pageNum - 1) * pageSize,
        take: pageSize,
        sortOrder: "desc",
        ...scopeParams, // follows the header hospital switcher
      };

      if (debouncedSearchTerm) query.name = debouncedSearchTerm;

      const res = await getPatientsByParams(query);
      if (res?.status === 200) {
        const newData = res.data.data;
        setPatients((prev) => (reset ? newData : [...prev, ...newData]));
        setHasMore(newData.length === pageSize); 
      }
    } catch (err) {
      console.error("Failed to fetch patients:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!hospitalReady) return;
    setPage(1);
    fetchPatients(1, true);
  }, [debouncedSearchTerm, hospitalId, hospitalReady]);

  const handleClaimView = (id: string) => {
    router.push(`/claims?name=${encodeURIComponent(id)}`);
  };

  useEffect(() => {
    if (!loaderRef.current || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !loading) {
          setPage((prev) => prev + 1);
        }
      },
      { threshold: 1 }
    );

    observer.observe(loaderRef.current);

    return () => observer.disconnect();
  }, [loaderRef.current, hasMore, loading]);

  // fetch when page changes
  useEffect(() => {
    if (page > 1) fetchPatients(page);
  }, [page]);

  return (
    <>
      <div className="p-4 md:p-5">
        {loading && <LoadingOverlay />}

        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <SearchInput value={searchTerm} onChange={setSearchTerm} />
          <button
            onClick={handleCreatePatient}
            className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4 " />
            <span className="hidden sm:block">New Patients</span>
          </button>
        </div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {patients?.length > 0 ? (
            patients?.map((patient, index) => (
              <div
                key={index}
                className="relative bg-white rounded-2xl shadow-md p-16 text-center"
              >
                {/* Edit/Delete */}
                <div className="absolute top-3 right-3 flex gap-2">
                  <Pencil
                    onClick={() => handleEditPatient(patient.id)}
                    className="w-4 h-4 text-gray-500 hover:text-blue-600 cursor-pointer"
                  />
                  {patient?.claimCount === 0 && (
                    <Trash2
                      onClick={() => handleDelete(patient.id)}
                      className="w-4 h-4 text-gray-500 hover:text-red-600 cursor-pointer"
                    />
                  )}
                </div>

                {/* Avatar */}
                <div className="w-24 h-24 mx-auto rounded-full bg-gray-300 mb-4 text-center flex justify-center items-center overflow-hidden">
                  {patient.url ? (
                    <img
                      src={patient?.url}
                      alt="profile"
                      className="object-cover w-full h-full"
                    />
                  ) : (
                    <span className="text-[50px] font-semibold text-primary ">
                      {patient.name.charAt(0)}
                    </span>
                  )}
                </div>

                {/* Patient Info */}
                <div className="text-gray-800 font-semibold">
                  {patient.name}
                </div>
                <div className="text-gray-600 mb-10">
                  Age: {patient.age} year
                </div>

                {/* View Claims Button */}
                {/* <Link href={`/claims/${patient.id}`}> */}
                {patient.claimCount > 0 ? (
                  <button
                    onClick={() => {
                      const claimCount = patient.claimCount;
                      if (claimCount === 1) {
                        if (patient.isClaimStatusDraft) {
                          return router.push(
                            `/newClaim/${patient.singleClaimRefNumber}`
                          ); // for draft claims
                        }
                        router.push(`/claims/${patient.singleClaimRefNumber}`); // for single non draft claim
                      } else {
                        router.push(`/claims?patientName=${patient.name}`); // for multiple claims
                      }
                    }}
                    className="cursor-pointer mt-4 w-full absolute bottom-0 left-0 bg-primary text-white px-4 py-4 rounded-b-2xl hover:bg-primary"
                  >
                    {patient.isClaimStatusDraft ? "Edit Claim" : "View Claims"}
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      router.push(`/newClaim?patientId=${patient.id}`)
                    }
                    className="cursor-pointer mt-4 w-full absolute bottom-0 left-0 bg-primary text-white px-4 py-4 rounded-b-2xl hover:bg-primary"
                  >
                    Add Claim
                  </button>
                )}
                {/* </Link> */}
              </div>
            ))
          ) : (
            <div></div>
          )}
        </div>
        {patients?.length == 0 ? (
          <div className="text-center w-full flex justify-center items-center h-[calc(100vh-300px)] md:h-[calc(100vh-210px)]">
            No record found
          </div>
        ) : (
          ""
        )}
        {hasMore && (
          <div ref={loaderRef} className="flex justify-center py-6">
            <span className="text-gray-500">Loading more...</span>
          </div>
        )}
        <PatientFormDialog
          open={openPatientDialog}
          onOpenChange={setOpenPatientDialog}
          onSubmit={handleSubmitPatient}
          defaultData={selectedPatient}
          isEditMode={!!selectedPatient}
           hospitals={hospitals} 
        />
        <DeletePopup
          open={openDeleteDialog}
          onOpenChange={setOpenDeleteDialog}
          onConfirm={confirmDelete}
          title="Do you want to delete this Patient?"
          confirmText="Delete"
          cancelText="Cancel"
        />
      </div>
    </>
  );
}
