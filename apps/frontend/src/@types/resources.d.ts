interface Resources {
  main: {
    _trackLangCode: "eng";
    common: {
      confirmUnsavedChanges: "You have unsaved changes. Leave anyway?";
    };
    languageSelector: {
      label: "Change language";
    };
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
          signInWithGoogle: "Sign in with Google";
          welcomeBack: "Welcome Back";
        };
        serverUnavailable: "The server does not answer. Trying again…";
      };
      movies: {
        cancelUpload: {
          cancel: "Continue Uploading";
          confirm: "Cancel Upload";
          message: "Are you sure you want to cancel the upload of {{filename}}? This action cannot be undone.";
          title: "Cancel Upload";
        };
        cancelUploadButtonLabel: "Cancel";
        delete: {
          cancel: "Cancel";
          confirm: "Delete";
          deleted: "Movie deleted successfully";
          error: "Failed to delete movie: {{error}}";
          message: "Are you sure you want to delete {{title}}? This action cannot be undone.";
          title: "Delete Movie";
        };
        details: {
          close: "Close";
          createRoom: "Create room";
          editMovie: "Edit movie";
          playLink: {
            audioStreams: "Audio Streams";
            button: "Create Play Link";
            cancel: "Cancel";
            close: "Close";
            description: "Select which streams to include in the play link. The generated URL will update as you make selections.";
            deselectAll: "Deselect All";
            error: "Failed to load streams";
            generate: "Generate Link";
            generatedLink: "Generated Link";
            linkCopied: "Link copied to clipboard";
            noPlayableStreamSelected: "Please select at least one video or audio stream";
            noStreamsAvailable: "No ready streams available for this movie";
            selectAll: "Select All";
            subtitleStreams: "Subtitle Streams";
            table: {
              bitrate: "Bitrate";
              channels: "Channels";
              language: "Language";
              name: "Name";
              normalized: "Normalized";
              resolution: "Resolution";
            };
            title: "Create Play Link";
            videoStreams: "Video Streams";
          };
          watchNow: "Watch now";
        };
        edit: {
          back: "Back to movies";
          clearTmdb: "Clear TMDB Info";
          error: "Failed to update movie: {{error}}";
          genresLabel: "Genres";
          loadError: "Failed to load movie";
          publishedLabel: "Published";
          save: "Save Changes";
          saved: "Movie updated successfully";
          title: "Edit Movie";
          titleLabel: "Title";
          tmdbCleared: "TMDB information cleared";
          tmdbImport: {
            button: "Import from TMDB";
            cancel: "Cancel";
            imported: "Movie data imported successfully";
            noResults: "No results found";
            searchLabel: "Search movie";
            startSearching: "Start typing to search for movies";
            title: "Import from TMDB";
            yearLabel: "Year";
          };
          transcoding: {
            actions: {
              clearAll: "Clear all";
              confirmClear: "Remove all transcodings?";
              freeze: "Freeze";
              transcodeAll: "Transcode all";
            };
            editDialog: {
              bitrateHelp: "Leave empty for automatic quality";
              bitrateHelpAudio: "Leave empty for {{kbps}} kbps for each channel";
              bitrateKbps: "Bitrate (kbps)";
              bitrateMbps: "Bitrate (Mbps)";
              cancel: "Cancel";
              channel51: "5.1 (6)";
              channel71: "7.1 (8)";
              channelMono: "Mono (1)";
              channelPassthrough: "Passthrough";
              channelStereo: "Stereo (2)";
              channelsLabel: "Channels";
              codecSingleOption: "Only codec currently supported";
              height: "Height";
              keepAspectRatio: "Keep aspect ratio";
              name: "Name";
              normalizeLoudness: "Normalize loudness";
              range: "From {{min}} to {{max}}";
              save: "Save";
              title: "Edit transcoding";
              toneMappingLabel: "Tone mapping (HDR → SDR)";
              width: "Width";
            };
            fields: {
              bitrate: "Bitrate";
              bitrateAuto: "Auto";
              channels: "Channels";
              codec: "Codec";
              hdr: "HDR";
              language: "Language";
              normalized: "Normalized";
              resolution: "Resolution";
              toneMapping: "Tone mapping";
              yes: "Yes";
            };
            flowControls: {
              enterFullscreen: "Enter fullscreen";
              exitFullscreen: "Exit fullscreen";
              fitView: "Fit view";
              lock: "Lock";
              unlock: "Unlock";
              zoomIn: "Zoom in";
              zoomOut: "Zoom out";
            };
            freeze: {
              busy: "Wait until the save and the running transcodings end";
              cancel: "Cancel";
              confirm: "Freeze";
              confirmText: "Freezing deletes the original upload. After that, nobody can change, add or start the transcodings of this movie. This cannot be undone.";
              confirmTitle: "Freeze the transcodings?";
              frozen: "Frozen";
              frozenNotice: "The transcodings of this movie are frozen. The original upload was deleted, so they cannot be changed or started again.";
              needsReady: "Freezing needs at least one ready output";
              notReadyWarning: "The outputs that are not ready will never be transcoded.";
              readyCount: "Ready outputs: {{ready}} of {{total}}.";
              success: "Transcodings frozen";
            };
            mediaType: {
              audio: "Audio";
              subtitles: "Subtitles";
              video: "Video";
            };
            node: {
              actions: {
                cancel: "Cancel transcoding";
                delete: "Delete transcoding";
                edit: "Edit transcoding";
                retry: "Retry transcoding";
                start: "Start transcoding";
              };
              status: {
                failed: "Transcoding failed";
                notReady: "Not ready";
                progress: "{{percent}}%";
                queued: "In the queue";
                ready: "Ready";
              };
              unnamed: "(unnamed)";
              unsupported: "Not supported yet: {{reason}}";
              unsupportedReason: {
                DOLBY_VISION_ONLY: "Dolby Vision profile 5";
                SUBTITLE_FORMAT: "subtitles that are not text";
              };
            };
            presets: {
              button: "Presets";
              vr: "VR";
              web: "Web";
            };
            save: {
              saved: "Saved";
              saving: "Saving…";
            };
            title: "Transcoding";
          };
          yearLabel: "Year";
        };
        search: {
          genresLabel: "Genres";
          noMoviesFound: "No movies found";
          noMoviesFoundDescription: "No movies found matching your search criteria.";
          searchLabel: "Search movies";
          yearsLabel: "Years";
        };
        sections: {
          "no-genre": "Uncategorized";
          "recently-published": "Recently added";
          unpublished: "Unpublished";
          uploading: "Uploading";
        };
        title: "Movies";
        uploadButtonLabel: "Upload";
        uploadDialog: {
          cancel: "Cancel";
          changeFile: "Change File";
          filenameMismatch: {
            continueAnyway: "Continue Anyway";
            warning: "Warning: The selected file name (<strong>{{selectedFile}}</strong>) doesn't match the original upload (<strong>{{originalFile}}</strong>).";
          };
          previousError: "Previous error:";
          resumeUpload: "Resume Upload";
          resumingUpload: "Resuming upload:";
          selectFile: "Select File";
          selectFiles: "Select Files";
          selectedFile: "Selected File:";
          selectedFiles: "Selected Files ({{count}}):";
          titleNew: "Upload Movie";
          titleResume: "Resume Upload";
          totalSize: "Total size:";
          upload: "Upload";
          uploadMultiple: "Upload {{count}} Movies";
        };
        watch: {
          loading: "Loading movie...";
          noTranscodings: "This movie is not ready to be played yet. Please wait for the transcoding process to complete.";
          title: "Watch Movie";
        };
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
        createDialog: {
          allowAnyoneToModifyLabel: "Allow anyone to modify";
          cancel: "Cancel";
          create: "Create";
          nameLabel: "Room Name";
          title: "Create Room";
        };
        createRoom: "Create Room";
        deleteDialog: {
          cancel: "Cancel";
          delete: "Delete";
          message: "Are you sure you want to delete this room? This action cannot be undone.";
          title: "Delete Room";
        };
        error: "Failed to load rooms";
        loading: "Loading rooms...";
        noRooms: "No rooms found";
        room: {
          backToRooms: "Back to rooms";
          chat: {
            disable: "Disable chat";
            enable: "Enable chat";
            placeholder: "Type your message and press Enter to send";
            send: "Send message";
            settings: {
              messageGap: "Message Gap";
              title: "Chat";
            };
          };
          deleted: "The room was deleted";
          loading: "Loading room...";
          noMovieSelected: "No movie selected";
          notFound: "This room does not exist or was deleted";
          roomTitle: "Room “{{name}}”";
          session: {
            cancel: "Cancel";
            confirmStart: {
              confirm: "Start session";
              message: "Are you sure you want to start the session? The movie will start playing for everyone.";
              title: "Start session";
            };
            confirmStop: {
              confirm: "Stop session";
              message: "Are you sure you want to stop the session? Everyone will be sent back to the waiting room.";
              title: "Stop session";
            };
            noMovieSelected: "Cannot start session: No movie selected";
            start: "Start session";
            stop: "Stop session";
          };
          settings: {
            anyoneCanPlay: "Anyone can play/pause";
            anyoneCanSeek: "Anyone can seek";
            cancel: "Cancel";
            change: "Change";
            movie: "Movie";
            noMoviesFound: "No movies found";
            open: "Room settings";
            permissions: "Permissions";
            remove: "Remove";
            roomName: "Room Name";
            save: "Save";
            searchMovie: "Search movie";
            selectMovie: "Select Movie";
            startSearching: "Start typing to search for movies";
            title: "Room Settings";
          };
          stateRefused: "You do not have permission to change the playback in this room";
        };
        roomCard: {
          viewing: "Viewing";
          waiting: "Waiting";
        };
        title: "Rooms";
      };
      users: {
        delete: {
          cancel: "Cancel";
          confirm: "Delete";
          message: "Are you sure you want to delete {{name}}? This action cannot be undone.";
          title: "Delete User";
        };
        edit: {
          accountActive: "Account Active";
          accountInactive: "Account Inactive";
          accountStatus: "Account Status";
          adminActiveNote: "Admin accounts cannot be deactivated";
          adminNote: "Admin users have all permissions automatically";
          back: "Back to users";
          error: "Failed to update user: {{error}}";
          loadError: "Failed to load user";
          permission: {
            admin: "Admin (full access)";
            processor: "Process movies";
            uploader: "Upload movies";
          };
          permissions: "Permissions";
          save: "Save Changes";
          saved: "User updated successfully";
          title: "Edit User";
        };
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
          actions: "Actions";
          active: "Active";
          delete: "Delete";
          edit: "Edit";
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
    player: {
      controls: {
        disableSubtitles: "Disable subtitles";
        enableSubtitles: "Enable subtitles";
        enterFullscreen: "Enter fullscreen";
        exitFullscreen: "Exit fullscreen";
        mute: "Mute";
        pause: "Pause";
        play: "Play";
        settings: "Settings";
        unmute: "Unmute";
      };
      settings: {
        audioTrack: "Audio Track";
        auto: "Auto";
        backgroundColor: "Background Color";
        backgroundOpacity: "Background Opacity";
        borderColor: "Border Color";
        borderWidth: "Border Width";
        font: "Font";
        fonts: {
          arial: "Arial";
          comicSans: "Comic Sans";
          courier: "Courier";
          georgia: "Georgia";
          helvetica: "Helvetica";
          impact: "Impact";
          inherit: "Default";
          monoSpace: "Monospace";
          timesNewRoman: "Times New Roman";
          verdana: "Verdana";
        };
        noAudioTracksAvailable: "No audio tracks available";
        noQualityOptionsAvailable: "No quality options available";
        noSubtitlesAvailable: "No subtitles available";
        opacity: "Opacity";
        previewSubtitle: "This is how subtitles will look like";
        resetToDefaults: "Reset to Defaults";
        style: "Style";
        subtitleCustomization: "Customize Appearance";
        subtitles: "Subtitles";
        subtitlesOff: "Off";
        textColor: "Text Color";
        textFont: "Font Family";
        textShadow: "Text Shadow";
        textSize: "Text Size";
        videoQuality: "Video Quality";
      };
    };
    serverErrors: {
      BAD_REQUEST: "Bad request";
      CHECKSUM_MISMATCH: "A part of the file arrived damaged";
      FORBIDDEN: "Forbidden";
      INVALID_MEDIA_FILE: "The file is not a video that can be read. The upload was removed.";
      NOT_FOUND: "Not found";
      NO_PLAYABLE_STREAM: "A play link needs at least one video or audio stream";
      NO_READY_TRANSCODING: "Unable to publish without at least one transcoding finished";
      TRANSCODINGS_FROZEN: "The transcodings of this movie are frozen and cannot be changed";
      TRANSCODING_NOT_FOUND: "The transcoding is not saved. Reload the page and try again.";
      UNAUTHORIZED: "Not authorized";
      UNKNOWN_ERROR: "Unknown error";
    };
    trackLangCodes: {
      eng: "English";
      spa: "Spanish";
    };
  };
}

export default Resources;
