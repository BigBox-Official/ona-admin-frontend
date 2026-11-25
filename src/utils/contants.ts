export class Constant {
  public static readonly TABLET_WIDTH = 1024;
  public static readonly MOBILE_WIDTH = 640;

  /** Rows per page on every table until the admin picks another size. */
  public static readonly PAGE_SIZE = 25;
  /** The sizes in the "Rows per page" dropdown. The API allows 1 to 100. */
  public static readonly PAGE_SIZES = [25, 50, 100];
  /** The API refuses a numbered page that starts further down than this many rows ("Narrow your search"). */
  public static readonly MAX_OFFSET = 10_000;
}
