package preset;

import java.nio.file.Files;
import java.nio.file.Path;

/** Prepares the writable browser storage folders before TripleA starts. */
public final class Preset {
  private Preset() {}

  public static void main(final String[] args) throws Exception {
    final Path userRoot = Path.of("/files/triplea");
    Files.createDirectories(userRoot.resolve("savedGames"));
    Files.createDirectories(userRoot.resolve("maps"));
    System.out.println("Preset ready: " + userRoot);
  }
}
