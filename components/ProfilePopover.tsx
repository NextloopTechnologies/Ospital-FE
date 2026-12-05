import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ChevronDown, Pencil, Eye } from "lucide-react";
import { Dispatch, SetStateAction, useState } from "react";
import Image from "next/image";
import { userImage } from "@/assets";
import { UserRole } from "@/types/comments";

interface UserPopoverProps {
  userName?: string;
  avatarUrl?: string;
  hospitalName?: string;
  address?: string;
  loggedInUserName: string;
  setOpenEditProfile: any;
  roles?: string;
  /** Replaces the default button when the caller supplies its own (e.g. the sidebar user card). */
  trigger?: React.ReactNode;
  profileData?: [
    {
      hospitalName?: string;
      address?: string;
      rateListUrl?: string;
      profileUrl?: string;
      rateListFileNames?: string[];
      name?: string;
    }
  ];
}

export const ProfilePopover: React.FC<UserPopoverProps> = ({
  userName,
  avatarUrl,
  hospitalName,
  address,
  profileData,
  loggedInUserName,
  setOpenEditProfile,
  roles,
  trigger,
}) => {
  const [openProfile, setOpenProfile] = useState(false);

  const handleViewRateList = (file) => {
    if (file) {
      const newWindow = window.open(file, "_blank");
      newWindow.onload = () => {
        newWindow.print();
      };
    }
  };

  return (
    <Popover open={openProfile} onOpenChange={setOpenProfile}>
      <PopoverTrigger asChild>
        {trigger ?? (
        <Button variant="ghost" className=" items-center gap-2 px-2">
          <span className="w-10 h-10 flex justify-center items-center  ">
            {profileData?.[0]?.profileUrl ? (
              <img
                src={profileData?.[0]?.profileUrl}
                alt="profile"
                className="m-auto w-7 h-7 rounded-full"
              />
            ) : (
              <Image
                src={userImage}
                alt="profile"
                className="mx-auto w-7 h-7 "
              />
            )}
          </span>
          <span className="text-sm font-medium">{profileData?.[0]?.name}</span>
          <ChevronDown
            className={`w-4 h-4 ${openProfile ? "rotate-180" : "rotate-0"}`}
          />
        </Button>
        )}
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="w-60 rounded-xl p-3">
        <div className=" items-start gap-4">
          <div className="flex flex-col items-center">
            {profileData?.[0]?.profileUrl != null ? (
              <div className="w-full flex justify-center items-center mb-4">
                <img
                  src={profileData?.[0]?.profileUrl}
                  alt="Preview"
                  className="w-24 h-24 object-cover rounded-full border"
                />
              </div>
            ) : (
              <div className="w-10 h-10 flex items-center justify-center mb-4 rounded-full border">
                <span className="text-[20px] font-semibold text-[#3E79D6]">
                  {profileData?.[0]?.name?.[0]}
                </span>
              </div>
            )}

            <div className="text-center">
              <h4 className="font-semibold text-sm">
                {profileData?.[0]?.name}
              </h4>
              <p className="text-xs text-muted-foreground">
                {profileData?.[0]?.address}
              </p>

              {/* {roles?.includes(UserRole.HOSPITAL) && (
                <div
                  onClick={() =>
                    handleViewRateList(profileData?.[0]?.rateListUrl)
                  }
                  className="flex justify-start items-start gap-x-2 my-1 px-4 py-2 hover:bg-[#3E79D6] cursor-pointer"
                >
                  <Eye className="w-4 h-4 hover:text-blue-600" />
                  <a href="#" className="text-xs font-medium block">
                    View Rate list
                  </a>
                </div>
              )} */}

              <div
                onClick={() => setOpenEditProfile(true)}
                className="flex justify-start items-start gap-x-2 px-4 py-2 bg-[#3E79D6] mt-4"
              >
                <Pencil className="w-4 h-4 text-[#FFFFFF]" />
                <a href="#" className="text-xs font-medium block text-white">
                  Edit Profile
                </a>
              </div>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};
