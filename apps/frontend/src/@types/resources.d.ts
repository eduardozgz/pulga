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
        error: "Failed to load users";
        loading: "Loading users...";
        noSearchResults: "No users found matching your search";
        noUsers: "No users found";
        searchLabel: "Search";
        settings: {
          cancel: "Cancel";
          save: "Save";
          saved: "Settings saved successfully";
          title: "User Settings";
          userAutoActivation: "Auto-activate new users";
          userAutoActivationDescription: "Automatically grant new users access to the platform";
        };
        settingsLabel: "Settings";
        table: {
          active: "Active";
          email: "Email";
          inactive: "Inactive";
          status: "Status";
          user: "User";
        };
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
