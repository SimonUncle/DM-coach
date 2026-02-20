import InputForm from "@/components/InputForm";
import AuthButton from "@/components/AuthButton";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold">DM Coach</h1>
        <p className="text-gray-500 mt-1">뭐라고 답하지?</p>
      </div>
      <InputForm />
      <AuthButton />
    </div>
  );
}
