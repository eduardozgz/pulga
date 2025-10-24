interface Resources {
  main: {
    "main-layout": {
      drawer: {
        logout: "Logout";
        movies: "Catalog";
        rooms: "Rooms";
        users: "Users";
      };
    };
    page: {
      authentication: {
        login: {
          pleaseSignIn: "Please sign in to continue";
          signInWithDiscord: "Sign in with Discord";
          welcomeBack: "Welcome Back";
        };
      };
      movies: {
        title: "Movies";
      };
      notAuthorized: {
        description: "You are not authorized to access this page.";
        goBack: "Go back";
        goHome: "Go to home";
        title: "Not authorized";
      };
      notFound: {
        description: "The page you are looking for does not exist.";
        goBack: "Go back";
        goHome: "Go to home";
        title: "Page not found";
      };
      rooms: {
        title: "Rooms";
      };
      users: {
        title: "Users";
      };
    };
    pageBar: {
      closeDrawer: "Close drawer";
      openDrawer: "Open drawer";
    };
    serverErrors: {
      UNKNOWN_ERROR: "Unknown error";
    };
  };
}

export default Resources;
