import { Card, CardContent } from "@/components/ui/card";
import { ReactNode } from "react";

type StatCardProps = {
  icon: ReactNode;
  value: string | number;
  label: string;
};

export default function DasboardStatCard({ icon, value, label }: StatCardProps) {
  return (
    <Card className="bg-primary-tint shadow-none border-none">
      <CardContent className="flex flex-col md:justify-start justify-center md:items-start items-center gap-4">
        <span className="w-12 h-12 rounded-full bg-primary flex justify-center items-center">
          {icon}
        </span>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-sm text-gray-500">{label}</p>
      </CardContent>
    </Card>
  );
}
