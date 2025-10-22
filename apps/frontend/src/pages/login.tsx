import LanguageSelector from "~/components/LanguageSelector";

export default function Login() {
  // TODO
  // if (isAuthenticated) {
  //   return <Navigate to={routes.$path()} />;
  // }

  return (
    <div className="h-screen w-screen">
      <LanguageSelector className="absolute top-0 right-0 z-10 p-3 text-white" />
    </div>
  );
}
